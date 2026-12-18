/** Shapes of API error responses, so the web app can show field-level messages. */

export interface FieldError {
  /** Dotted path of the invalid field, e.g. "netMonthlyIncome". Empty for whole-body errors. */
  path: string;
  message: string;
}

export interface ValidationErrorResponse {
  statusCode: 400;
  message: 'Validation failed';
  errors: FieldError[];
}
