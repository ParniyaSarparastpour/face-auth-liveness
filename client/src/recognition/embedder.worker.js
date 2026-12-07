import { loadFaceNet, embedImage } from './faceNet.js';


self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      const backend = await loadFaceNet(data.baseUrl, data.backend);
      self.postMessage({ type: 'loaded', backend });
    } else if (data.type === 'embed') {
      const embedding = await embedImage(data.image);
      self.postMessage({ type: 'embedding', id: data.id, embedding });
    }
  } catch (error) {
    self.postMessage({ type: 'error', id: data.id, message: error.message });
  }
};