import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '../config/index.js';

const DOWNLOAD_URL_TTL_SECONDS = 300;

function createClient(endpoint) {
  return new S3Client({
    endpoint,
    region: config.storage.region,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.storage.accessKeyId,
      secretAccessKey: config.storage.secretAccessKey,
    },
  });
}

// Server-side calls use the internal endpoint; download links must be reachable by browsers.
const s3 = createClient(config.storage.endpoint);
const presigner = createClient(config.storage.publicEndpoint);
const Bucket = config.storage.bucket;

export async function putObject({ key, body, contentType }) {
  await s3.send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType }));
}

export async function deleteObject(key) {
  await s3.send(new DeleteObjectCommand({ Bucket, Key: key }));
}

export async function createDownloadUrl(key) {
  const url = await getSignedUrl(presigner, new GetObjectCommand({ Bucket, Key: key }), {
    expiresIn: DOWNLOAD_URL_TTL_SECONDS,
  });
  return { url, expiresInSeconds: DOWNLOAD_URL_TTL_SECONDS };
}

export async function isStorageReady() {
  try {
    await s3.send(new HeadBucketCommand({ Bucket }));
    return true;
  } catch {
    return false;
  }
}
