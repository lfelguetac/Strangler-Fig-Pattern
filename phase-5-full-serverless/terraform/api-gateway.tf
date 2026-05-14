resource "aws_apigatewayv2_api" "main" {
  name = "${var.environment}-strangler-fig-api"
  protocol_type = "HTTP"
  cors_configuration {
    allow_origins = ["*"]
    allow_methods = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
    allow_headers = ["*"]
  }
}

resource "aws_apigatewayv2_stage" "main" {
  api_id = aws_apigatewayv2_api.main.id
  name = "$default"
  auto_deploy = true
}

# All integrations point to Lambdas - NO MONOLITH
resource "aws_apigatewayv2_integration" "notifications" {
  api_id = aws_apigatewayv2_api.main.id; integration_type = "AWS_PROXY"
  integration_uri = aws_lambda_function.notifications.invoke_arn
  integration_method = "POST"; payload_format_version = "2.0"
}

resource "aws_apigatewayv2_integration" "reports" {
  api_id = aws_apigatewayv2_api.main.id; integration_type = "AWS_PROXY"
  integration_uri = aws_lambda_function.reports.invoke_arn
  integration_method = "POST"; payload_format_version = "2.0"
}

resource "aws_apigatewayv2_integration" "catalog" {
  api_id = aws_apigatewayv2_api.main.id; integration_type = "AWS_PROXY"
  integration_uri = aws_lambda_function.catalog.invoke_arn
  integration_method = "POST"; payload_format_version = "2.0"
}

resource "aws_apigatewayv2_integration" "orders" {
  api_id = aws_apigatewayv2_api.main.id; integration_type = "AWS_PROXY"
  integration_uri = aws_lambda_function.orders.invoke_arn
  integration_method = "POST"; payload_format_version = "2.0"
}

resource "aws_apigatewayv2_integration" "users" {
  api_id = aws_apigatewayv2_api.main.id; integration_type = "AWS_PROXY"
  integration_uri = aws_lambda_function.users.invoke_arn
  integration_method = "POST"; payload_format_version = "2.0"
}

# All routes point to Lambdas
resource "aws_apigatewayv2_route" "notifications" {
  api_id = aws_apigatewayv2_api.main.id
  route_key = "ANY /notifications/{proxy+}"
  target = "integrations/${aws_apigatewayv2_integration.notifications.id}"
}

resource "aws_apigatewayv2_route" "reports" {
  api_id = aws_apigatewayv2_api.main.id
  route_key = "ANY /reports/{proxy+}"
  target = "integrations/${aws_apigatewayv2_integration.reports.id}"
}

resource "aws_apigatewayv2_route" "catalog" {
  api_id = aws_apigatewayv2_api.main.id
  route_key = "ANY /products/{proxy+}"
  target = "integrations/${aws_apigatewayv2_integration.catalog.id}"
}

resource "aws_apigatewayv2_route" "orders" {
  api_id = aws_apigatewayv2_api.main.id
  route_key = "ANY /orders/{proxy+}"
  target = "integrations/${aws_apigatewayv2_integration.orders.id}"
}

resource "aws_apigatewayv2_route" "users" {
  api_id = aws_apigatewayv2_api.main.id
  route_key = "ANY /users/{proxy+}"
  target = "integrations/${aws_apigatewayv2_integration.users.id}"
}

# Lambda permissions
resource "aws_lambda_permission" "api_gateway" {
  for_each = toset(["notifications", "reports", "catalog", "orders", "users"])
  statement_id = "AllowAPIGatewayInvoke"
  action = "lambda:InvokeFunction"
  function_name = aws_lambda_function[each.value].function_name
  principal = "apigateway.amazonaws.com"
  source_arn = "${aws_apigatewayv2_api.main.execution_arn}/*/*"
}
