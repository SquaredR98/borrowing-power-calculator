import { BadRequestException, StandardSchemaValidationPipe } from '@nestjs/common';

import type { FieldError, ValidationErrorResponse } from '@bp/shared';

/**
 * Validates any @Body/@Query/@Param that declares a `schema` (we use zod schemas
 * from @bp/shared) and returns errors in one predictable shape:
 *
 *   { statusCode: 400, message: 'Validation failed', errors: [{ path, message }] }
 *
 * The web form maps `path` back to the field that's wrong.
 */
export function createValidationPipe(): StandardSchemaValidationPipe {
  return new StandardSchemaValidationPipe({
    exceptionFactory: (issues) => {
      const errors: FieldError[] = issues.map((issue) => ({
        path: (issue.path ?? [])
          .map((segment) => (typeof segment === 'object' ? segment.key : segment))
          .join('.'),
        message: issue.message,
      }));
      const body: ValidationErrorResponse = {
        statusCode: 400,
        message: 'Validation failed',
        errors,
      };
      return new BadRequestException(body);
    },
  });
}
