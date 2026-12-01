package com.billing.master;

import com.billing.master.dto.ProductVariantData;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ProductVariantQuery {

    private final JdbcTemplate jdbcTemplate;

    public List<ProductVariantData> list(Long productId) {
        if (productId == null || productId <= 0) {
            return List.of();
        }
        return jdbcTemplate.query(
                "SELECT id, product_id, IFNULL(size,'') AS size, IFNULL(color,'') AS color, stock, mrp, cost " +
                        "FROM prod_batch WHERE product_id = ? ORDER BY size, color, id",
                this::map,
                productId
        );
    }

    public Map<Long, List<ProductVariantData>> allByProduct() {
        Map<Long, List<ProductVariantData>> map = new LinkedHashMap<>();
        jdbcTemplate.query(
                "SELECT id, product_id, IFNULL(size,'') AS size, IFNULL(color,'') AS color, stock, mrp, cost " +
                        "FROM prod_batch ORDER BY product_id, size, color, id",
                rs -> {
                    ProductVariantData row = mapRow(rs);
                    map.computeIfAbsent(row.getProductId(), k -> new ArrayList<>()).add(row);
                }
        );
        return map;
    }

    public static boolean hasSized(List<ProductVariantData> variants) {
        if (variants == null) {
            return false;
        }
        return variants.stream().anyMatch(ProductVariantQuery::isSized);
    }

    public static boolean isSized(ProductVariantData variant) {
        return variant != null && (!blank(variant.getSize()).isEmpty() || !blank(variant.getColor()).isEmpty());
    }

    public static String label(String size, String color) {
        String s = blank(size);
        String c = blank(color);
        if (s.isEmpty() && c.isEmpty()) {
            return "";
        }
        if (s.isEmpty()) {
            return c;
        }
        if (c.isEmpty()) {
            return s;
        }
        return s + " / " + c;
    }

    public static String displayName(String name, String size, String color) {
        String product = name == null ? "" : name;
        String variant = label(size, color);
        return variant.isEmpty() ? product : product + " (" + variant + ")";
    }

    public static String blank(String value) {
        return value == null ? "" : value.trim();
    }

    private ProductVariantData map(ResultSet rs, int i) throws SQLException {
        return mapRow(rs);
    }

    private ProductVariantData mapRow(ResultSet rs) throws SQLException {
        ProductVariantData row = new ProductVariantData();
        row.setId(rs.getLong("id"));
        row.setProductId(rs.getLong("product_id"));
        row.setSize(rs.getString("size"));
        row.setColor(rs.getString("color"));
        row.setStock(rs.getDouble("stock"));
        row.setMrp(rs.getDouble("mrp"));
        row.setCost(rs.getDouble("cost"));
        return row;
    }
}
