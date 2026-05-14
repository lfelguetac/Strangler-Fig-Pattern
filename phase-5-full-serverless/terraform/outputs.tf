output "api_gateway_url" {
  value = aws_apigatewayv2_stage.main.invoke_url
}

output "routing_table" {
  value = {
    "/notifications/*" = "Lambda + DynamoDB"
    "/reports/*"       = "Lambda"
    "/products/*"      = "Lambda + DynamoDB"
    "/orders/*"        = "Lambda + DynamoDB"
    "/users/*"         = "Lambda + DynamoDB"
    "/api/*"           = "NO MONOLITH - ALL MIGRATED"
  }
}

output "lambda_functions" {
  value = {
    notifications = aws_lambda_function.notifications.arn
    reports       = aws_lambda_function.reports.arn
    catalog       = aws_lambda_function.catalog.arn
    orders        = aws_lambda_function.orders.arn
    users         = aws_lambda_function.users.arn
  }
}

output "dynamodb_tables" {
  value = {
    notifications = aws_dynamodb_table.notifications.name
    catalog       = aws_dynamodb_table.catalog.name
    orders        = aws_dynamodb_table.orders.name
    users         = aws_dynamodb_table.users.name
  }
}

output "migration_complete" {
  value = "Monolith has been fully strangler-figged! All functionality is now serverless."
}
