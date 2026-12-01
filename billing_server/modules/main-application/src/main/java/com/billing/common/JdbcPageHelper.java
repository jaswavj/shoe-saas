package com.billing.common;

import com.billing.core.pagination.PageParams;
import com.billing.core.pagination.PageResult;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public final class JdbcPageHelper {

    private JdbcPageHelper() {
    }

    public static <T> PageResult<T> query(
            JdbcTemplate jdbc,
            String selectSql,
            RowMapper<T> mapper,
            int page,
            int size,
            Object... args
    ) {
        int p = PageParams.page(page);
        int s = PageParams.size(size);
        String countSql = "SELECT COUNT(*) FROM (" + stripTrailingOrderBy(selectSql) + ") _page_cnt";
        Long total = jdbc.queryForObject(countSql, Long.class, args);
        long totalVal = total == null ? 0L : total;
        String pagedSql = selectSql + " LIMIT ? OFFSET ?";
        List<Object> argList = new ArrayList<>(Arrays.asList(args));
        argList.add(s);
        argList.add((long) p * s);
        List<T> items = jdbc.query(pagedSql, mapper, argList.toArray());
        return PageResult.of(items, totalVal, p, s);
    }

    /** MySQL rejects ORDER BY inside a COUNT(*) derived table (no LIMIT). */
    static String stripTrailingOrderBy(String sql) {
        if (sql == null) {
            return "";
        }
        String text = sql.trim();
        int depth = 0;
        int orderAt = -1;
        for (int i = 0; i <= text.length() - 8; i++) {
            char c = text.charAt(i);
            if (c == '(') {
                depth++;
            } else if (c == ')') {
                depth--;
            } else if (depth == 0 && regionMatchesIgnoreCase(text, i, "ORDER BY")) {
                orderAt = i;
            }
        }
        return orderAt >= 0 ? text.substring(0, orderAt).trim() : text;
    }

    private static boolean regionMatchesIgnoreCase(String text, int offset, String token) {
        if (offset > 0 && !isSqlBoundary(text.charAt(offset - 1))) {
            return false;
        }
        int end = offset + token.length();
        if (end < text.length() && !isSqlBoundary(text.charAt(end))) {
            return false;
        }
        return text.regionMatches(true, offset, token, 0, token.length());
    }

    private static boolean isSqlBoundary(char c) {
        return Character.isWhitespace(c) || c == ')' || c == '(' || c == ',' || c == ';';
    }

    public static <T> PageResult<T> slice(List<T> all, int page, int size) {
        if (all == null || all.isEmpty()) {
            return PageResult.of(List.of(), 0, PageParams.page(page), PageParams.size(size));
        }
        int p = PageParams.page(page);
        int s = PageParams.size(size);
        int from = p * s;
        if (from >= all.size()) {
            return PageResult.of(List.of(), all.size(), p, s);
        }
        int to = Math.min(from + s, all.size());
        return PageResult.of(all.subList(from, to), all.size(), p, s);
    }
}
