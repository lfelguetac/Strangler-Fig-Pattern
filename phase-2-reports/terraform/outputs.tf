output "api_gateway_url" {
  description = "API Gateway URL - single entry point"
  value       = aws_apigatewayv2_stage.main.invoke_url
}

output "routing_table" {
  description = "Current routing configuration"
  value = {
    "/notifications/*" = "Lambda (${aws_lambda_function.notifications.function_name})"
    "/reports/*"       = "Lambda (${aws_lambda_function.reports.function_name})"
    "/api/*"           = "Monolith (${var.monolith_url})"
  }
}

output "lambda_functions" {
  value = {
    notifications = aws_lambda_function.notifications.arn
    reports       = aws_lambda_function.reports.arn
  }
}
