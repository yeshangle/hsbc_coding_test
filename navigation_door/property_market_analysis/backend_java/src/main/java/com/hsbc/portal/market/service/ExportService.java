package com.hsbc.portal.market.service;

import com.hsbc.portal.market.model.House;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 导出服务：把（过滤后的）数据集序列化为 CSV。
 */
@Service
public class ExportService {

    private static final String HEADER =
            "id,square_footage,bedrooms,bathrooms,year_built,lot_size,"
                    + "distance_to_city_center,school_rating,price\n";

    public String toCsv(List<House> houses) {
        StringBuilder sb = new StringBuilder(HEADER);
        for (House h : houses) {
            sb.append(h.id()).append(',')
                    .append(h.squareFootage()).append(',')
                    .append(h.bedrooms()).append(',')
                    .append(h.bathrooms()).append(',')
                    .append(h.yearBuilt()).append(',')
                    .append(h.lotSize()).append(',')
                    .append(h.distanceToCityCenter()).append(',')
                    .append(h.schoolRating()).append(',')
                    .append(h.price()).append('\n');
        }
        return sb.toString();
    }
}
