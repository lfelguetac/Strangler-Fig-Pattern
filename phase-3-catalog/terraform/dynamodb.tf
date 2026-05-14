# Notifications Table (Phase 1)
resource "aws_dynamodb_table" "notifications" {
  name         = "${var.environment}-notifications"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }

  tags = { Name = "notifications-table" }
}

# Catalog Table (NEW in Phase 3)
resource "aws_dynamodb_table" "catalog" {
  name         = "${var.environment}-catalog"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }

  attribute {
    name = "category"
    type = "S"
  }

  global_secondary_index {
    name            = "CategoryIndex"
    hash_key        = "category"
    projection_type = "ALL"
  }

  tags = { Name = "catalog-table" }
}
