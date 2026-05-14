output "api_gateway_url" {
  description = "API Gateway URL - single entry point for all requests"
  value       = aws_apigatewayv2_stage.main.invoke_url
}

output "api_gateway_id" {
  description = "API Gateway ID"
  value       = aws_apigatewayv2_api.main.id
}

output "notifications_lambda_arn" {
  description = "Notifications Lambda ARN"
  value       = aws_lambda_function.notifications.arn
}

output "notifications_table_name" {
  description = "DynamoDB table name for notifications"
  value       = aws_dynamodb_table.notifications.name
}

output "monolith_integration_url" {
  description = "Monolith URL configured in API Gateway"
  value       = var.monolith_url
}
