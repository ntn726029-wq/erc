
export const GAS_CONFIG = {
  URL: 'https://script.google.com/macros/s/AKfycbxmUe6tw18tHQKmy-D3Uy6oJqsc_hRSCq-tzgm5mobOUQWwBsN3yaFNWnFuG-AIv6YX/exec',
  TOKEN: 'sk_erc_ahkk12e265f45620ghi789'
};

export async function uploadImageToDrive(file: File | Blob, fileName: string = 'image.jpg'): Promise<string> {
  const formData = new FormData();
  // The GAS script expects 'token' and 'image' in e.parameter
  // When using FormData, GAS parses the fields into e.parameter
  formData.append('token', GAS_CONFIG.TOKEN);
  formData.append('image', file, fileName);

  try {
    // We must use 'no-cors' if the GAS script doesn't handle CORS correctly, 
    // but the user's script HAS doOptions and sets headers, so 'cors' should work.
    // However, GAS redirects (302) to a different URL for the result.
    // fetch handles redirects by default.
    const response = await fetch(GAS_CONFIG.URL, {
      method: 'POST',
      body: formData,
      mode: 'cors',
    });

    if (!response.ok) {
      throw new Error(`Upload failed with status: ${response.status}`);
    }

    const result = await response.json();
    if (result.success && result.url) {
      return result.url;
    } else {
      throw new Error(result.error || 'Unknown upload error');
    }
  } catch (error) {
    console.error('Error uploading to Drive:', error);
    throw error;
  }
}
