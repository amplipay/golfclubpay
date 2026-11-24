import {
    AddedFailedMessages,
    AddedsuccessMessages,
    UpdatedsuccessMessages,
    DeletedsuccessMessages,
    requiredMessage,
    errorMessages,
    commonMessage,
    notFound,
} from "../Core/messages.js";
import { statusCodes } from "../Core/constant.js";
import { createResponse } from "../helper/responseHelper.js";
import { Prisma } from "../generated/prisma/client.ts";
import { prisma } from "../db/client.js";

// Reports used MongoDB aggregation pipelines; these are the SQL equivalents.
// Dates are grouped in UTC, like MongoDB's $year/$month/$dayOfMonth.
// COUNT() comes back from PostgreSQL as a BigInt, so it is converted to Number.


// CREATE SALES REPORT
export const getMonthlySalesReport = async () => {
    try {
        // Only successful, non-deleted payments count toward sales
        const rows = await prisma.$queryRaw`
            SELECT EXTRACT(YEAR FROM created_at AT TIME ZONE 'UTC')::int AS year,
                   EXTRACT(MONTH FROM created_at AT TIME ZONE 'UTC')::int AS month,
                   COALESCE(SUM(paid_amount), 0)::float8 AS "totalSales"
            FROM payments
            WHERE is_deleted = false AND status = 'success'
            GROUP BY 1, 2
            ORDER BY 1, 2`;
        const monthlySales = rows.map((r) => ({
            _id: { year: r.year, month: r.month },
            totalSales: r.totalSales,
        }));

        const months = [
            "Jan", "Feb", "Mar", "Apr", "May", "Jun",
            "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
        ];

        const result = months.map((name, index) => {
            const monthData = monthlySales.find((m) => m._id.month === index + 1);
            return {
                month: name,
                totalSales: monthData ? monthData.totalSales : 0,
            };
        });
        return createResponse(statusCodes.OK, null, result);
    } catch (error) {
        console.error("Error generating monthly sales report:", error);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};

// 🧾 Daily Summary (Filter by Date Range)
export const getDailySummaryReport = async (startDate, endDate) => {
    try {
        const dateFilter =
            startDate && endDate
                ? Prisma.sql`AND created_at >= ${new Date(startDate)} AND created_at <= ${new Date(endDate)}`
                : Prisma.empty;

        const rows = await prisma.$queryRaw`
            SELECT EXTRACT(YEAR FROM created_at AT TIME ZONE 'UTC')::int AS year,
                   EXTRACT(MONTH FROM created_at AT TIME ZONE 'UTC')::int AS month,
                   EXTRACT(DAY FROM created_at AT TIME ZONE 'UTC')::int AS day,
                   COALESCE(SUM(paid_amount), 0)::float8 AS "totalSales",
                   COALESCE(SUM(discount), 0)::float8 AS "totalDiscount",
                   COUNT(*) AS "totalTransactions"
            FROM payments
            WHERE is_deleted = false AND status = 'success' ${dateFilter}
            GROUP BY 1, 2, 3
            ORDER BY 1 DESC, 2 DESC, 3 DESC`;
        const summary = rows.map((r) => ({
            _id: { year: r.year, month: r.month, day: r.day },
            totalSales: r.totalSales,
            totalDiscount: r.totalDiscount,
            totalTransactions: Number(r.totalTransactions),
        }));

        const result = summary.map((item) => ({
            date: `${String(item._id.day).padStart(2, "0")}-${String(item._id.month).padStart(2, "0")}-${item._id.year}`,
            totalSales: item.totalSales || 0,
            totalDiscount: item.totalDiscount || 0,
            totalTransactions: item.totalTransactions || 0,
        }));

        return createResponse(statusCodes.OK, null, result);
    } catch (error) {
        console.error("Error generating daily summary:", error);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};

// Utility function to get start and end of day/month
const getDateRange = (type) => {
    const now = new Date();
    let start, end;

    if (type === "day") {
        start = new Date(now.setHours(0, 0, 0, 0));
        end = new Date(now.setHours(23, 59, 59, 999));
    } else if (type === "month") {
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    }

    return { start, end };
};

const generateSalesReport = async (startDate, endDate) => {
    // Note: like the old version, this ignores startDate/endDate and covers
    // all rentals (the date filter was commented out).
    const report = await prisma.$queryRaw`
        SELECT r.product_id AS "_id",
               MIN(p.name) AS "productName",
               MIN(p.category) AS "category",
               COALESCE(SUM(r.quantity), 0)::float8 AS "totalQuantity",
               COALESCE(SUM(r.total_amount), 0)::float8 AS "totalRevenue",
               COALESCE(SUM(r.discount), 0)::float8 AS "totalDiscount",
               COALESCE(SUM(r.total_amount - r.discount), 0)::float8 AS "netRevenue"
        FROM rentals r
        JOIN products p ON p.id = r.product_id
        WHERE r.status IN ('rented', 'returned')
        GROUP BY r.product_id
        ORDER BY "totalRevenue" DESC`;

    // optional: calculate totals summary
    const summary = report.reduce(
        (acc, cur) => {
            acc.totalRevenue += cur.totalRevenue;
            acc.totalDiscount += cur.totalDiscount;
            acc.netRevenue += cur.netRevenue;
            acc.totalQuantity += cur.totalQuantity;
            return acc;
        },
        { totalRevenue: 0, totalDiscount: 0, netRevenue: 0, totalQuantity: 0 }
    );

    return { summary, details: report };
};

export const getDailySalesReportOfRental = async () => {
    try {
        const { start, end } = getDateRange("day");
        const data = await generateSalesReport(start, end);
        return createResponse(statusCodes.OK, null, data);
    } catch (err) {
        console.error("Error while making payment for rental:", err);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};

const generateMonthlySalesSummary = async () => {
    const report = await prisma.$queryRaw`
        SELECT COALESCE(SUM(quantity), 0)::float8 AS "totalQuantity",
               COALESCE(SUM(total_amount), 0)::float8 AS "totalRevenue",
               COALESCE(SUM(discount), 0)::float8 AS "totalDiscount",
               COALESCE(SUM(total_amount - discount), 0)::float8 AS "netRevenue",
               EXTRACT(YEAR FROM rented_date AT TIME ZONE 'UTC')::int AS year,
               EXTRACT(MONTH FROM rented_date AT TIME ZONE 'UTC')::int AS month
        FROM rentals
        WHERE status IN ('rented', 'returned')
        GROUP BY year, month
        ORDER BY year, month`;

    return report;
};

export const getMonthlySalesReportOfRental = async () => {
    try {

        const data = await generateMonthlySalesSummary();
        return createResponse(statusCodes.OK, null, data);
    } catch (err) {
        console.error("Error while making payment for rental:", err);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,

            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};

