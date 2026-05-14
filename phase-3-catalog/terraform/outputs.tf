output "api_gateway_url" {
  value = aws_apigatewayv2_stage.main.invoke_url
}

output "routing_table" {
  value = {
    "/notifications/*" = "Lambda + DynamoDB"
    "/reports/*"       = "Lambda (anti-corruption layer)"
    "/products/*"      = "Lambda + DynamoDB"
    "/api/*"           = "Monolith (users, orders)"
  }
}

output "lambda_functions" {
  value = {
    notifications = aws_lambda_function.notifications.arn
    reports       = aws_lambda_function.reports.arn
    catalog       = aws_lambda_function.catalog.arn
  }
}

output "dynamodb_tables" {
  value = {
    notifications = aws_dynamodb_table.notifications.name
    catalog       = aws_dynamodb_table.catalog.name
  }
}
