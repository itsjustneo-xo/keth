"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import type { ApexOptions } from "apexcharts";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export interface LineSeries {
    name: string;
    data: Record<string, number>;
}

export interface ApexLineChartProps {
    data?: Record<string, number>;
    series?: LineSeries[];
    title?: string;
    width?: number | string;
    height?: number | string;
    color?: string | string[];
    xLabel?: string;
    yLabel?: string;
    curveType?: "smooth" | "straight";
    legendPosition?: "top" | "right" | "bottom" | "left";
    classes?: string;
}

export default function LineChart({
    data,
    series,
    title = "",
    width = "100%",
    height = 300,
    color = "#1E49E2",
    xLabel = "X",
    yLabel = "Y",
    curveType = "smooth",
    legendPosition = "bottom",
    classes = "",
}: ApexLineChartProps) {
    const { theme } = useTheme();
    const isDark = theme === "dark";

    let finalSeries: { name: string; data: number[] }[] = [];
    let categories: string[] = [];

    if (series && series.length > 0) {
        categories = Object.keys(series[0].data);
        finalSeries = series.map((s) => ({
            name: s.name,
            data: categories.map((cat) => s.data[cat] ?? 0),
        }));
    } else if (data) {
        categories = Object.keys(data);
        finalSeries = [
            {
                name: title || yLabel,
                data: categories.map((cat) => data[cat]),
            },
        ];
    } else {
        return null;
    }

    const colorArr = Array.isArray(color)
        ? color
        : finalSeries.map(() => color);

    const options: ApexOptions = {
        chart: {
            type: "line",
            toolbar: { show: false },
            background: "transparent",
        },
        theme: {
            mode: isDark ? "dark" : "light",
        },
        title: title
            ? {
                text: title,
                align: "center",
            }
            : undefined,
        stroke: {
            curve: curveType,
            width: 2,
        },
        markers: {
            size: 4,
            colors: colorArr,
        },
        colors: colorArr,
        xaxis: {
            categories,
            title: { text: xLabel },
        },
        yaxis: {
            title: { text: yLabel },
        },
        legend: {
            position: legendPosition,
        },
        dataLabels: {
            enabled: false,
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
                type="line"
                width="100%"
                height="100%"
            />
        </div>
    );
}