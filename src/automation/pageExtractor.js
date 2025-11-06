// Page Extractor Worker - Automated Facebook Page Discovery
// Extracts all pages managed by an account with smart scrolling

import { EventEmitter } from 'events';
import { logger } from '../utils/logger.js';

/**
 * PageExtractor Class
 * Automatically extracts Facebook pages from a logged-in account
 * Uses EventEmitter to report progress in real-time
 */
class PageExtractor extends EventEmitter {
  constructor(browserManager, pageService) {
    super();
    this.browserManager = browserManager;
    this.pageService = pageService;

    // Configuration
    this.maxScrollAttempts = 50; // Maximum scroll attempts
    this.scrollDelay = 2000; // 2 seconds between scrolls
    this.noChangeThreshold = 3; // Stop scrolling after 3 attempts with no new pages
    this.pageTimeout = 60000; // 60 second page load timeout

    // Facebook page URLs (multiple selectors for robustness)
    this.facebookPagesUrls = [
      'https://www.facebook.com/pages/?category=your_pages&ref=bookmarks',
      'https://www.facebook.com/pages/?category=your_pages',
      'https://m.facebook.com/pages/?category=your_pages'
    ];
  }

  /**
   * Main extraction method
   * @param {Object} account - Account object with credentials
   * @returns {Object} - Extraction result
   */
  async extractPages(account) {
    const startTime = Date.now();
    let browser = null;
    let context = null;
    let page = null;

    try {
      // Validate account
      if (!account || !account.account_id) {
        throw new Error('Invalid account object');
      }

      this.emit('started', {
        accountId: account.account_id,
        accountName: account.account_name || account.uid,
        timestamp: new Date().toISOString()
      });

      logger.info(`🔍 Starting page extraction for account: ${account.account_name || account.uid}`);

      // Launch browser with account context
      const launchResult = await this.browserManager.launchAccountBrowser(account, {
        headless: false // Show browser for debugging
      });

      if (!launchResult.success) {
        throw new Error(`Failed to launch browser: ${launchResult.error}`);
      }

      browser = launchResult.browser;
      page = launchResult.page;

      // Wait for page to be ready
      await page.waitForLoadState('domcontentloaded', { timeout: this.pageTimeout });

      // Try multiple URLs for robustness
      let navigationSuccess = false;
      let lastError = null;

      for (const pagesUrl of this.facebookPagesUrls) {
        try {
          logger.info(`📄 Navigating to: ${pagesUrl}`);

          await page.goto(pagesUrl, {
            waitUntil: 'domcontentloaded',
            timeout: this.pageTimeout
          });

          // Wait a bit for content to load
          await page.waitForTimeout(3000);

          // Check if we're on the pages list (look for common elements)
          const isPagesList = await this.verifyPagesListPage(page);

          if (isPagesList) {
            logger.info(`✅ Successfully navigated to pages list`);
            navigationSuccess = true;
            break;
          } else {
            logger.warn(`⚠️ Page doesn't appear to be pages list, trying next URL...`);
          }
        } catch (error) {
          lastError = error;
          logger.warn(`⚠️ Navigation failed for ${pagesUrl}: ${error.message}`);
        }
      }

      if (!navigationSuccess) {
        throw new Error(`Failed to navigate to pages list: ${lastError?.message || 'Unknown error'}`);
      }

      // Perform smart scroll to load all pages
      this.emit('scrolling', { status: 'Starting smart scroll to load all pages' });
      const pages = await this.smartScrollAndParse(page, account);

      // Save pages to database
      let savedCount = 0;
      let skippedCount = 0;
      let errorCount = 0;

      for (const pageData of pages) {
        try {
          // Check if page already exists
          const existingPage = await this.pageService.getPageByUid(pageData.uid_page_id);

          if (existingPage) {
            // Update existing page
            const updateResult = await this.pageService.updatePage(existingPage.page_id, {
              page_name: pageData.page_name,
              page_url: pageData.page_url,
              followers: pageData.followers,
              category: pageData.category
            });

            if (updateResult.success) {
              skippedCount++;
              logger.info(`📝 Updated existing page: ${pageData.page_name}`);
            }
          } else {
            // Add new page
            const addResult = await this.pageService.addPage({
              ...pageData,
              linked_account_id: account.account_id
            });

            if (addResult.success) {
              savedCount++;
              this.emit('pageFound', {
                page: pageData,
                saved: true
              });
              logger.info(`✅ Saved new page: ${pageData.page_name}`);
            } else {
              errorCount++;
              logger.warn(`⚠️ Failed to save page: ${pageData.page_name} - ${addResult.error}`);
            }
          }
        } catch (error) {
          errorCount++;
          logger.error(`❌ Error saving page ${pageData.page_name}: ${error.message}`);
        }
      }

      // Close browser
      if (browser) {
        await this.browserManager.closeSession(launchResult.sessionId);
      }

      const elapsed = Date.now() - startTime;
      const result = {
        success: true,
        totalFound: pages.length,
        newPages: savedCount,
        updatedPages: skippedCount,
        errors: errorCount,
        duration: elapsed,
        accountId: account.account_id
      };

      this.emit('completed', result);
      logger.info(`🎉 Page extraction completed: ${savedCount} new, ${skippedCount} updated, ${errorCount} errors (${elapsed}ms)`);

      return result;

    } catch (error) {
      logger.error(`❌ Page extraction failed: ${error.message}`);

      // Clean up browser on error
      if (browser) {
        try {
          await browser.close();
        } catch (closeError) {
          logger.error(`Error closing browser: ${closeError.message}`);
        }
      }

      this.emit('error', {
        error: error.message,
        accountId: account?.account_id
      });

      return {
        success: false,
        error: error.message,
        accountId: account?.account_id
      };
    }
  }

  /**
   * Verify we're on the pages list page
   * @param {Page} page - Playwright page object
   * @returns {boolean} - True if on pages list
   */
  async verifyPagesListPage(page) {
    try {
      // Check for multiple indicators that we're on the pages list
      const indicators = await page.evaluate(() => {
        // Look for text containing "Pages" or "Your Pages"
        const bodyText = document.body.innerText.toLowerCase();
        const hasPageText = bodyText.includes('your pages') || bodyText.includes('pages you manage');

        // Look for page cards or links
        const hasPageElements = document.querySelectorAll('[href*="/pages/"], a[href*="facebook.com/"]').length > 0;

        return {
          hasPageText,
          hasPageElements
        };
      });

      return indicators.hasPageText || indicators.hasPageElements;
    } catch (error) {
      logger.warn(`Error verifying pages list: ${error.message}`);
      return false;
    }
  }

  /**
   * Smart scroll algorithm - scrolls until no new pages are found
   * @param {Page} page - Playwright page object
   * @param {Object} account - Account object
   * @returns {Array} - Array of page objects
   */
  async smartScrollAndParse(page, account) {
    const extractedPages = new Map(); // Use Map to deduplicate by UID
    let previousHeight = 0;
    let noChangeCount = 0;
    let scrollAttempt = 0;

    logger.info(`📜 Starting smart scroll algorithm...`);

    while (scrollAttempt < this.maxScrollAttempts && noChangeCount < this.noChangeThreshold) {
      scrollAttempt++;

      // Parse visible pages before scrolling
      const visiblePages = await this.parseVisiblePages(page, account);

      let newPagesCount = 0;
      for (const pageData of visiblePages) {
        if (!extractedPages.has(pageData.uid_page_id)) {
          extractedPages.set(pageData.uid_page_id, pageData);
          newPagesCount++;

          this.emit('pageFound', {
            page: pageData,
            saved: false,
            total: extractedPages.size
          });
        }
      }

      logger.info(`📊 Scroll ${scrollAttempt}: Found ${newPagesCount} new pages (Total: ${extractedPages.size})`);

      // Get current scroll height
      const currentHeight = await page.evaluate(() => document.body.scrollHeight);

      // Scroll to bottom
      await page.evaluate(() => {
        window.scrollTo(0, document.body.scrollHeight);
      });

      // Wait for new content to load
      await page.waitForTimeout(this.scrollDelay);

      // Check if height changed
      if (currentHeight === previousHeight) {
        noChangeCount++;
        logger.info(`⏸️ No height change (${noChangeCount}/${this.noChangeThreshold})`);
      } else {
        noChangeCount = 0; // Reset counter if height changed
        previousHeight = currentHeight;
      }

      // Also try clicking "See More" or "Load More" buttons if they exist
      try {
        const seeMoreButton = await page.$('div[role="button"]:has-text("See More"), div[role="button"]:has-text("Load More")');
        if (seeMoreButton) {
          await seeMoreButton.click();
          await page.waitForTimeout(1000);
          logger.info(`🔘 Clicked "See More" button`);
          noChangeCount = 0; // Reset counter after clicking
        }
      } catch (error) {
        // Ignore if button not found
      }
    }

    logger.info(`✅ Smart scroll completed after ${scrollAttempt} attempts`);
    return Array.from(extractedPages.values());
  }

  /**
   * Parse visible pages from the current page
   * Uses multiple selector strategies for robustness
   * @param {Page} page - Playwright page object
   * @param {Object} account - Account object
   * @returns {Array} - Array of page objects
   */
  async parseVisiblePages(page, account) {
    try {
      const pages = await page.evaluate(() => {
        const extractedPages = [];

        // Strategy 1: Look for links with /pages/ in href
        const pageLinks = document.querySelectorAll('a[href*="/pages/"]');

        for (const link of pageLinks) {
          try {
            const href = link.getAttribute('href');
            if (!href) continue;

            // Extract page ID from URL
            const pageIdMatch = href.match(/\/pages\/([^\/\?]+)/);
            if (!pageIdMatch) continue;

            const uidPageId = pageIdMatch[1];

            // Skip if it's a generic pages link
            if (uidPageId === 'pages' || uidPageId === 'create') continue;

            // Get page name from link text or nearby elements
            let pageName = link.innerText.trim();

            // Try to find name in parent elements if link text is empty
            if (!pageName || pageName.length < 2) {
              const parent = link.closest('div[role="article"], div[data-pagelet]');
              if (parent) {
                const nameElement = parent.querySelector('span[role="heading"], h3, h4, strong');
                if (nameElement) {
                  pageName = nameElement.innerText.trim();
                }
              }
            }

            // Skip if no valid name found
            if (!pageName || pageName.length < 2) continue;

            // Try to extract follower count
            let followers = 0;
            const parent = link.closest('div[role="article"], div[data-pagelet]');
            if (parent) {
              const bodyText = parent.innerText;

              // Look for patterns like "1.2K followers", "500 likes", etc.
              const followerMatch = bodyText.match(/([\d.,]+[KMB]?)\s*(followers?|likes?)/i);
              if (followerMatch) {
                followers = this.parseFollowerCount(followerMatch[1]);
              }
            }

            // Try to extract category
            let category = null;
            if (parent) {
              const categoryMatch = parent.innerText.match(/Category:\s*([^\n]+)/i);
              if (categoryMatch) {
                category = categoryMatch[1].trim();
              }
            }

            extractedPages.push({
              uid_page_id: uidPageId,
              page_name: pageName,
              page_url: href.startsWith('http') ? href : `https://facebook.com${href}`,
              followers: followers,
              category: category
            });
          } catch (error) {
            console.error('Error parsing page link:', error);
          }
        }

        // Strategy 2: Look for data-pageid attributes (backup)
        const pageElements = document.querySelectorAll('[data-pageid]');
        for (const element of pageElements) {
          try {
            const uidPageId = element.getAttribute('data-pageid');
            if (!uidPageId) continue;

            // Check if already found
            if (extractedPages.some(p => p.uid_page_id === uidPageId)) continue;

            // Get page name
            const nameElement = element.querySelector('h3, h4, [role="heading"], strong');
            const pageName = nameElement ? nameElement.innerText.trim() : 'Unknown Page';

            // Get page URL
            const linkElement = element.querySelector('a[href]');
            const pageUrl = linkElement
              ? (linkElement.href.startsWith('http') ? linkElement.href : `https://facebook.com${linkElement.href}`)
              : `https://facebook.com/${uidPageId}`;

            extractedPages.push({
              uid_page_id: uidPageId,
              page_name: pageName,
              page_url: pageUrl,
              followers: 0,
              category: null
            });
          } catch (error) {
            console.error('Error parsing page element:', error);
          }
        }

        return extractedPages;
      });

      // Deduplicate by UID
      const uniquePages = [];
      const seenUids = new Set();

      for (const page of pages) {
        if (!seenUids.has(page.uid_page_id)) {
          seenUids.add(page.uid_page_id);
          uniquePages.push(page);
        }
      }

      return uniquePages;
    } catch (error) {
      logger.error(`Error parsing visible pages: ${error.message}`);
      return [];
    }
  }

  /**
   * Parse follower count from text (e.g., "1.2K" -> 1200)
   * @param {string} text - Follower count text
   * @returns {number} - Numeric follower count
   */
  parseFollowerCount(text) {
    if (!text) return 0;

    try {
      // Remove commas and spaces
      text = text.replace(/[,\s]/g, '');

      // Check for multipliers
      const multipliers = {
        'K': 1000,
        'M': 1000000,
        'B': 1000000000
      };

      for (const [suffix, multiplier] of Object.entries(multipliers)) {
        if (text.toUpperCase().endsWith(suffix)) {
          const num = parseFloat(text.slice(0, -1));
          return Math.floor(num * multiplier);
        }
      }

      // No multiplier, just parse as number
      return parseInt(text, 10) || 0;
    } catch (error) {
      return 0;
    }
  }
}

export default PageExtractor;
