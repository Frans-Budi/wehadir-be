export interface StoredImage {
  key: string;
  mime: string;
  size: number;
}

export interface SignedImageUrl {
  url: string;
  expiresAt: string;
}

export interface StorageAdapter {
  putImage(input: { buffer: Buffer; mime: string; folder: string }): Promise<StoredImage>;

  signedImageUrl(key: string): Promise<SignedImageUrl>;

  remove(key: string): Promise<void>;
}
