resource "aws_dynamodb_table" "notifications" {
  name = "${var.environment}-notifications"
  billing_mode = "PAY_PER_REQUEST"
  hash_key = "id"
  attribute { name = "id"; type = "S" }
  tags = { Name = "notifications-table" }
}

resource "aws_dynamodb_table" "catalog" {
  name = "${var.environment}-catalog"
  billing_mode = "PAY_PER_REQUEST"
  hash_key = "id"
  attribute { name = "id"; type = "S" }
  attribute { name = "category"; type = "S" }
  global_secondary_index {
    name = "CategoryIndex"; hash_key = "category"; projection_type = "ALL"
  }
  tags = { Name = "catalog-table" }
}

resource "aws_dynamodb_table" "orders" {
  name = "${var.environment}-orders"
  billing_mode = "PAY_PER_REQUEST"
  hash_key = "id"
  attribute { name = "id"; type = "S" }
  attribute { name = "order_id"; type = "S" }
  attribute { name = "user_id"; type = "S" }
  global_secondary_index {
    name = "OrderIdIndex"; hash_key = "order_id"; projection_type = "ALL"
  }
  global_secondary_index {
    name = "UserIdIndex"; hash_key = "user_id"; projection_type = "ALL"
  }
  tags = { Name = "orders-table" }
}

resource "aws_dynamodb_table" "users" {
  name = "${var.environment}-users"
  billing_mode = "PAY_PER_REQUEST"
  hash_key = "id"
  attribute { name = "id"; type = "S" }
  attribute { name = "email"; type = "S" }
  global_secondary_index {
    name = "EmailIndex"; hash_key = "email"; projection_type = "ALL"
  }
  tags = { Name = "users-table" }
}
