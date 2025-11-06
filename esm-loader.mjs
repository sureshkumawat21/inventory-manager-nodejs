// Custom ESM loader to handle electron:// protocol
export async function resolve(specifier, context, defaultResolve) {
  // Handle electron:// protocol by converting to file:// protocol
  if (specifier.startsWith('electron://')) {
    const filePath = specifier.replace('electron://', 'file://');
    return defaultResolve(filePath, context);
  }
  
  // Handle relative imports that might have electron:// protocol issues
  if (specifier.startsWith('./') || specifier.startsWith('../')) {
    try {
      return defaultResolve(specifier, context);
    } catch (error) {
      if (error.code === 'ERR_UNSUPPORTED_ESM_URL_SCHEME') {
        // Convert to file:// protocol
        const { parentURL } = context;
        if (parentURL && parentURL.startsWith('electron://')) {
          const baseURL = parentURL.replace('electron://', 'file://');
          const resolvedURL = new URL(specifier, baseURL).href;
          return defaultResolve(resolvedURL, { ...context, parentURL: baseURL });
        }
      }
      throw error;
    }
  }
  
  return defaultResolve(specifier, context);
}

export async function load(url, context, defaultLoad) {
  // Handle electron:// URLs by converting to file:// URLs
  if (url.startsWith('electron://')) {
    const fileUrl = url.replace('electron://', 'file://');
    return defaultLoad(fileUrl, context);
  }
  
  return defaultLoad(url, context);
}