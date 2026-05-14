data "archive_file" "notifications_lambda" {
  type        = "zip"
  source_dir  = "${path.module}/../lambdas/notifications"
  output_path = "${path.module}/../lambdas/notifications.zip"
}

resource "aws_iam_role" "notifications_lambda" {
  name = "${var.environment}-notifications-lambda-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "lambda.amazonaws.com"
        }
      }
    ]
  })
}

resource "aws_iam_role_policy" "notifications_lambda" {
  name = "${var.environment}-notifications-lambda-policy"
  role = aws_iam_role.notifications_lambda.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents"
        ]
        Resource = "arn:aws:logs:*:*:*"
      },
      {
        Effect = "Allow"
        Action = [
          "dynamodb:GetItem",
          "dynamodb:PutItem",
          "dynamodb:UpdateItem",
          "dynamodb:DeleteItem",
          "dynamodb:Scan",
          "dynamodb:Query"
        ]
        Resource = [
          aws_dynamodb_table.notifications.arn,
          "${aws_dynamodb_table.notifications.arn}/index/*"
        ]
      }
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
    variables = {
      NOTIFICATIONS_TABLE = aws_dynamodb_table.notifications.name
    }
  }

  tags = {
    Name = "notifications-lambda"
  }
}
