import type { DecodedClientTokenPayload } from '@vercel/blob/client';
import { headersForPresignedPut, verifyPresignedRequest } from '../presign.ts';
import {
  type BlobContext,
  HttpError,
  contentTypeAllowed,
  hasReadWriteAccess,
  isPresignedUrlRequest,
  validateClientUploadToken,
} from './common.ts';

export function authorizeUpload(ctx: BlobContext, pathname: string) {
  const { request, url } = ctx;
  if (isPresignedUrlRequest(url)) {
    ctx.presign = verifyPresignedRequest(url, 'put', { pathname });
    return headersForPresignedPut(url, request.headers);
  }

  if (hasReadWriteAccess(request)) {
    return request.headers;
  }

  ctx.clientToken = validateClientUploadToken(request, pathname);
  const headers = new Headers(request.headers);
  headers.set('x-cache-control-max-age', String(ctx.clientToken.cacheControlMaxAge ?? 30 * 86400));
  return headers;
}

export function assertClientUploadConstraints(token: DecodedClientTokenPayload, blob: Blob, headers: Headers) {
  const contentType = headers.get('x-content-type') || blob.type || 'application/octet-stream';
  if (token.allowedContentTypes?.length && !contentTypeAllowed(contentType, token.allowedContentTypes)) {
    throw new HttpError(undefined, 400, 'content_type_not_allowed');
  }

  if (token.maximumSizeInBytes !== undefined && blob.size > token.maximumSizeInBytes) {
    throw new HttpError(undefined, 413, 'file_too_large');
  }
}
