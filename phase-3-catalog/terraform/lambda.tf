# Notifications Lambda
data "archive_file" "notifications_lambda" {
  type        = "zip"
  source_dir  = "${path.module}/../lambdas/notifications"
  output_path = "${path.module}/../lambdas/notifications.zip"
}

resource "aws_iam_role" "notifications_lambda" {
  name = "${var.environment}-notifications-lambda-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{ Action = "sts:AssumeRole", Effect = "Allow", Principal = { Service = "lambda.amazonaws.com" } }]
  })
}

resource "aws_iam_role_policy" "notifications_lambda" {
  name = "${var.environment}-notifications-lambda-policy"
  role = aws_iam_role.notifications_lambda.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = ["logs:*"], Resource = "arn:aws:logs:*:*:*" },
      { Effect = "Allow", Action = ["dynamodb:*"], Resource = aws_dynamodb_table.notifications.arn }
    ]
  })
}

resource "aws_lambda_function" "notifications" {
  filename         = data.archive_file.notifications_lambda.output_path
  function_name    = "${var.environment}-notifications"
  role             = aws_iam_role.notifications_lambda.arn
  handler          = "handler.handler"
  runtime          = "nodejs20.x"
  memory_size      = var.lambda_memory_size
  timeout          = var.lambda_timeout
  source_code_hash = data.archive_file.notifications_lambda.output_base64sha256
  environment {
    variables = { NOTIFICATIONS_TABLE = aws_dynamodb_table.notifications.name }
  }
}

# Reports Lambda
data "archive_file" "reports_lambda" {
  type        = "zip"
  source_dir  = "${path.module}/../lambdas/reports"
  output_path = "${path.module}/../lambdas/reports.zip"
}

resource "aws_iam_role" "reports_lambda" {
  name = "${var.environment}-reports-lambda-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{ Action = "sts:AssumeRole", Effect = "Allow", Principal = { Service = "lambda.amazonaws.com" } }]
  })
}

resource "aws_iam_role_policy" "reports_lambda" {
  name = "${var.environment}-reports-lambda-policy"
  role = aws_iam_role.reports_lambda.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = ["logs:*"], Resource = "arn:aws:logs:*:*:*" }
    ]
  })
}

resource "aws_lambda_function" "reports" {
  filename         = data.archive_file.reports_lambda.output_path
  function_name    = "${var.environment}-reports"
  role             = aws_iam_role.reports_lambda.arn
  handler          = "handler.handler"
  runtime          = "nodejs20.x"
  memory_size      = var.lambda_memory_size
  timeout          = 30
  source_code_hash = data.archive_file.reports_lambda.output_base64sha256
  environment {
    variables = { MONOLITH_URL = var.monolith_url }
  }
}

# Catalog Lambda (NEW in Phase 3)
data "archive_file" "catalog_lambda" {
  type        = "zip"
  source_dir  = "${path.module}/../lambdas/catalog"
  output_path = "${path.module}/../lambdas/catalog.zip"
}

resource "aws_iam_role" "catalog_lambda" {
  name = "${var.environment}-catalog-lambda-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{ Action = "sts:AssumeRole", Effect = "Allow", Principal = { Service = "lambda.amazonaws.com" } }]
  })
}

resource "aws_iam_role_policy" "catalog_lambda" {
  name = "${var.environment}-catalog-lambda-policy"
  role = aws_iam_role.catalog_lambda.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = ["logs:*"], Resource = "arn:aws:logs:*:*:*" },
      { Effect = "Allow", Action = ["dynamodb:*"], Resource = [aws_dynamodb_table.catalog.arn, "${aws_dynamodb_table.catalog.arn}/index/*"] }
    ]
  })
}

resource "aws_lambda_function" "catalog" {
  filename         = data.archive_file.catalog_lambda.output_path
  function_name    = "${var.environment}-catalog"
  role             = aws_iam_role.catalog_lambda.arn
  handler          = "handler.handler"
  runtime          = "nodejs20.x"
  memory_size      = var.lambda_memory_size
  timeout          = var.lambda_timeout
  source_code_hash = data.archive_file.catalog_lambda.output_base64sha256
  environment {
    variables = { CATALOG_TABLE = aws_dynamodb_table.catalog.name }
  }
}
