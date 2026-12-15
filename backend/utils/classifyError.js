
const PERMANENT_ERRORS = new Set([
  'AccessDenied',
  'InvalidAccessKeyId',
  'SignatureDoesNotMatch',
  'NoSuchBucket',
  'InvalidCoursePrefix',
  'CoursePrefixMismatch',
  'InvalidArgument',
  'CredentialsProviderError',
]);

const TEMPORARY_ERRORS = new Set([
  'TimeoutError',
  'RequestTimeout',
  'SlowDown',
  'Throttling',
  'ThrottlingException',
  'ServiceUnavailable',
  'InternalError',
  'InternalFailure',
  'ECONNRESET',
  'ETIMEDOUT',
  'ECONNREFUSED',
  'EAI_AGAIN',
  'NetworkingError',
]);

const TEMPORARY_HTTP_CODES = new Set([
  408, 429, 500, 502, 503, 504,
]);


// Classify an individual error
const classifySingleError = (error) => {

  const codes = [
    error?.code,
    error?.Code,
    error?.name,
    error?.cause?.code,
  ].filter(Boolean);

  const httpStatus = error?.$metadata?.httpStatusCode;

  // 1. Check permanent errors
  const permanentCode = codes.find(
    (code) => PERMANENT_ERRORS.has(code)
  );

  if (permanentCode) {
    return {
      errorType: 'PERMANENT',
      errorCode: permanentCode,
    };
  }

  // 2. Check temporary errors
  const temporaryCode = codes.find(
    (code) => TEMPORARY_ERRORS.has(code)
  );

  if (temporaryCode) {
    return {
      errorType: 'TEMPORARY',
      errorCode: temporaryCode,
    };
  }

  // 3. Check HTTP status codes
  if (TEMPORARY_HTTP_CODES.has(httpStatus)) {
    return {
      errorType: 'TEMPORARY',
      errorCode: `HTTP_${httpStatus}`,
    };
  }

  // 4. Unknown error
  return {
    errorType: 'UNKNOWN',
    errorCode: codes[0] || 'UnknownError',
  };
};


// Main error classification function
export const classifyError = (error) => {

  // Handle S3 batch deletion errors
  if (
    error?.name === 'S3BatchDeleteError' &&
    Array.isArray(error.s3Errors) &&
    error.s3Errors.length > 0
  ) {

    const results = error.s3Errors.map(
      (item) => classifySingleError(item)
    );

    // Give priority to permanent errors
    const permanent = results.find(
      (item) => item.errorType === 'PERMANENT'
    );

    if (permanent) {
      return permanent;
    }

    // Check for unknown errors
    const unknown = results.find(
      (item) => item.errorType === 'UNKNOWN'
    );

    if (unknown) {
      return unknown;
    }

    // All remaining errors are temporary
    return results[0];
  }

  // Handle normal AWS and custom errors
  return classifySingleError(error);
};
