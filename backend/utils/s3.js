
import 'dotenv/config';

import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  DeleteObjectsCommand,
} from '@aws-sdk/client-s3';

import { getSignedUrl as getCloudFrontSignedUrl } from '@aws-sdk/cloudfront-signer';

import { readFile,stat} from 'node:fs/promises';

import { createReadStream } from 'node:fs';

import path from 'node:path';



const bucket = process.env.AWS_S3_BUCKET_NAME;

if (!process.env.AWS_REGION || !bucket) 
{
  throw new Error('Missing AWS_REGION or AWS_S3_BUCKET_NAME in .env');
}

export const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

export const uploadToS3 = async ({filePath,key,contentType,}) => {

  const fileStats = await stat(filePath);  //gets information about the local file. in bytes
  //suppose your video size is 100 MB.

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: createReadStream(filePath),
      ContentLength: fileStats.size, 
      ContentType: contentType,
    })
  );
  return key;
};



export const uploadThumbnailToS3 = async ({
  buffer,
  key,
  contentType,
}) => {

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Invalid or empty thumbnail buffer');
  }

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentLength: buffer.length,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );

  return key;
};


export const deleteFromS3 = async (key) => {

  if (!key) return;

  await s3.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );
};


export const createSignedMediaUrl = async (key) => {

  if (!key) return null;

  const expiresIn = 15*60; // 900 sec => 15min

  const domain = process.env.CLOUDFRONT_DOMAIN; //Your CloudFront distribution domain
  const keyPairId = process.env.CLOUDFRONT_PUBLIC_KEY_ID; //ID of the CloudFront public key used for verification
  const privateKeyPath = process.env.CLOUDFRONT_PRIVATE_KEY_PATH; //Location of the corresponding private key file


  if (!domain || !keyPairId || !privateKeyPath) 
  {
    throw new Error('Missing CloudFront configuration');
  }


  const resolvedKeyPath = path.resolve(process.cwd(), privateKeyPath); //create path for reading private key 
  const privateKey = await readFile(resolvedKeyPath, 'utf8'); //Reads the file as text.
  

  const url = `https://${domain}/${key
    .split('/')
    .map(encodeURIComponent) //If you don't use encodeURIComponent at all, special characters like spaces, #, ?, or & inside a filename will break the URL.
    .join('/')}`;

  const expiresAt = Date.now() + expiresIn * 1000;

  const playbackUrl = getCloudFrontSignedUrl({
    url,
    keyPairId,
    privateKey,
    dateLessThan: new Date(expiresAt).toISOString(),
  });

  return {
    playbackUrl,
    expiresAt,
  };
};


export const createThumbnailUrl = (key) => {

  if (!key) return '';

  const domain = process.env.CLOUDFRONT_DOMAIN;

  if (!domain) {
    throw new Error('Missing CloudFront domain configuration');
  }

  const encodedKey = key
    .split('/')
    .map(encodeURIComponent)
    .join('/');

  return `https://${domain}/${encodedKey}`;
};


export const deleteS3Prefix = async (prefix) => {
  // 1. Validate course prefix
  if (!/^courses\/[a-fA-F0-9]{24}\/$/.test(prefix)) {
    const error = new Error('Invalid course S3 prefix');

    error.name = 'InvalidCoursePrefix';

    throw error;
  }

  // 2. Delete all objects under the course prefix
  while (true) {
    const listed = await s3.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        MaxKeys: 1000,
      })
    );

    const objects = (listed.Contents || [])
      .filter((item) => item.Key)
      .map((item) => ({
        Key: item.Key,
      }));

    // 3. Empty prefix means cleanup is successful
    if (objects.length === 0) {
      return;
    }

    // 4. Delete objects in batches
    const deleted = await s3.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: {
          Objects: objects,
          Quiet: true,
        },
      })
    );

    // 5. Preserve individual S3 deletion errors
    if (deleted.Errors?.length > 0) {
      const error = new Error(
        `Failed to delete ${deleted.Errors.length} S3 objects`
      );

      error.name = 'S3BatchDeleteError';

      error.s3Errors = deleted.Errors.map((item) => ({
        key: item.Key,
        code: item.Code,
        message: item.Message,
      }));

      throw error;
    }
  }
};
