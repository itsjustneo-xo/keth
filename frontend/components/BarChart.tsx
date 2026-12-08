"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import type { ApexOptions } from "apexcharts";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export interface BarSeries {
    name: string;
    data: Record<string, number>;
}

export interface ApexBarChartProps {
    data?: Record<string, number>;
    series?: BarSeries[];
    title?: string;
    width?: string | number;
    height?: string | number;
    color?: string | string[];
    xLabel?: string;
    yLabel?: string;
    legendPosition?: "top" | "right" | "bottom" | "left";
    classes?: string;
    stacked?: boolean;
    horizontal?: boolean;
}

export default function BarChart({
    data,
    series,
    title = "Bar Chart",
    width = "100%",
    height = 300,
    color = "#1E49E2",
    xLabel = "Categories",
    yLabel = "Values",
    legendPosition = "bottom",
    classes = "",
    stacked = false,
    horizontal = false,
}: ApexBarChartProps) {
    const { theme } = useTheme();
    const isDark = theme === "dark";

    let categories: string[] = [];
    let finalSeries: { name: string; data: number[] }[] = [];

    if (series && series.length) {
        categories = Object.keys(series[0].data);
        finalSeries = series.map((s) => ({
            name: s.name,
            data: categories.map((cat) => s.data[cat] ?? 0),
        }));
    } else if (data) {
        categories = Object.keys(data);
        finalSeries = [
            {
                name: title,
                data: categories.map((cat) => data[cat]),
            },
        ];
    } else {
        return null;
    }

    const colorsArr = Array.isArray(color)
        ? color
        : finalSeries.map(() => color);

    const options: ApexOptions = {
        chart: {
            type: "bar",
            stacked: stacked,
            toolbar: { show: false },
            background: "transparent",
        },
        theme: {
            mode: isDark ? "dark" : "light",
        },
        title: {
            text: title,
            align: "center",
        },
        plotOptions: {
            bar: {
                horizontal,
                borderRadius: stacked ? 0 : 2,
                columnWidth: "50%",
            },
        },
        colors: colorsArr,
        dataLabels: { enabled: false },
        xaxis: {
            categories,
            title: { text: horizontal ? yLabel : xLabel },
        },
        yaxis: {
            title: { text: horizontal ? xLabel : yLabel },
        },
        legend: {
            position: legendPosition,
        },
    };

    return (
        <div
            className={`relative w-full h-full ${classes}`}
            style={{ width, height }}
        >
            <Chart
                options={options}
                series={finalSeries}
                type="bar"
                width="100%"
                height="100%"
            />
        </div>
    );
}