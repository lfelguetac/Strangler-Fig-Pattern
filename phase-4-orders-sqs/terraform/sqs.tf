# Order Events Queue - Lambda sends events, Monolith consumes
resource "aws_sqs_queue" "order_events" {
  name                        = "${var.environment}-order-events.fifo"
  fifo_queue                  = true
  content_based_deduplication = false
  message_retention_seconds   = 1209600 # 14 days
  visibility_timeout_seconds  = 30
  delay_seconds               = 0

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.order_events_dlq.arn
    maxReceiveCount     = 3
  })

  tags = { Name = "order-events-queue" }
}

# Dead Letter Queue for order events
resource "aws_sqs_queue" "order_events_dlq" {
  name                      = "${var.environment}-order-events-dlq.fifo"
  fifo_queue                = true
  message_retention_seconds = 1209600
  tags                      = { Name = "order-events-dlq" }
}

# Order Results Queue - Monolith sends results back to Lambda
resource "aws_sqs_queue" "order_results" {
  name                        = "${var.environment}-order-results.fifo"
  fifo_queue                  = true
  content_based_deduplication = false
  message_retention_seconds   = 3600 # 1 hour
  visibility_timeout_seconds  = 30

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.order_results_dlq.arn
    maxReceiveCount     = 3
  })

  tags = { Name = "order-results-queue" }
}

resource "aws_sqs_queue" "order_results_dlq" {
  name                      = "${var.environment}-order-results-dlq.fifo"
  fifo_queue                = true
  message_retention_seconds = 1209600
  tags                      = { Name = "order-results-dlq" }
}

# Queue policies
resource "aws_sqs_queue_policy" "order_events" {
  queue_url = aws_sqs_queue.order_events.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "AllowLambdaToSend"
        Effect    = "Allow"
        Principal = { AWS = "*" }
        Action    = "sqs:SendMessage"
        Resource  = aws_sqs_queue.order_events.arn
        Condition = {
          ArnEquals = { "aws:SourceArn" = "*" }
        }
      }
    ]
  })
}
