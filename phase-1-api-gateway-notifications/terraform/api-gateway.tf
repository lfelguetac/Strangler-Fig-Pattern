resource "aws_apigatewayv2_api" "main" {
  name          = "${var.environment}-strangler-fig-api"
  protocol_type = "HTTP"

  cors_configuration {
    allow_origins = ["*"]
    allow_methods = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
    allow_headers = ["*"]
  }

  tags = {
    Name = "strangler-fig-api-gateway"
  }
}

# Stage
resource "aws_apigatewayv2_stage" "main" {
  api_id      = aws_apigatewayv2_api.main.id
  name        = "$default"
  auto_deploy = true
}

# Lambda integration for notifications
resource "aws_apigatewayv2_integration" "notifications" {
  api_id             = aws_apigatewayv2_api.main.id
  integration_type   = "AWS_PROXY"
  integration_uri    = aws_lambda_function.notifications.invoke_arn
  integration_method = "POST"
  payload_format_version = "2.0"
}

# HTTP integration for monolith (proxy all other requests)
resource "aws_apigatewayv2_integration" "monolith" {
  api_id             = aws_apigatewayv2_api.main.id
  integration_type   = "HTTP_PROXY"
  integration_uri    = var.monolith_url
  integration_method = "ANY"
  payload_format_version = "1.0"
}

# Route for notifications - ALL methods
resource "aws_apigatewayv2_route" "notifications" {
  api_id    = aws_apigatewayv2_api.main.id
  route_key = "ANY /notifications/{proxy+}"
  target    = "integrations/${aws_apigatewayv2_integration.notifications.id}"
}

# Catch-all route for monolith
resource "aws_apigatewayv2_route" "monolith" {
  api_id    = aws_apigatewayv2_api.main.id
  route_key = "ANY /{proxy+}"
  target    = "integrations/${aws_apigatewayv2_integration.monolith.id}"
}

# Lambda permission for API Gateway
resource "aws_lambda_permission" "api_gateway" {
  statement_id  = "AllowAPIGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.notifications.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.main.execution_arn}/*/*"
}
