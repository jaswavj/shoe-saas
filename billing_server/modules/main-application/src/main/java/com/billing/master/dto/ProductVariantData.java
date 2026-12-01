package com.billing.master.dto;

import lombok.Data;

@Data
public class ProductVariantData {
    private Long id;
    private Long productId;
    private String size;
    private String color;
    private Double stock;
    private Double mrp;
    private Double cost;
}
