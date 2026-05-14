output "api_gateway_url" {
  value = aws_apigatewayv2_stage.main.invoke_url
}

output "routing_table" {
  value = {
    "/notifications/*" = "Lambda + DynamoDB"
    "/reports/*"       = "Lambda (anti-corruption)"
    "/products/*"      = "Lambda + DynamoDB"
    "/orders/*"        = "Lambda + DynamoDB + SQS → Monolith"
    "/api/users/*"     = "Monolith (LAST remaining)"
  }
}

output "sqs_queues" {
  value = {
    order_events     = aws_sqs_queue.order_events.url
    order_events_dlq = aws_sqs_queue.order_events_dlq.url
    order_results    = aws_sqs_queue.order_results.url
    order_results_dlq = aws_sqs_queue.order_results_dlq.url
  }
}

output "lambda_functions" {
  value = {
    notifications = aws_lambda_function.notifications.arn
    reports       = aws_lambda_function.reports.arn
    catalog       = aws_lambda_function.catalog.arn
    orders        = aws_lambda_function.orders.arn
  }
}
