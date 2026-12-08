"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import type { ApexOptions } from "apexcharts";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export interface ApexMixedChartProps {
    barData: { name: string; data: Record<string, number> };
    lineData: { name: string; data: Record<string, number> };
    title?: string;
    width?: number | string;
    height?: number | string;
    barColor?: string;
    lineColor?: string;
    xLabel?: string;
    yLabel?: string;
    curveType?: "smooth" | "straight";
    legendPosition?: "top" | "right" | "bottom" | "left";
    classes?: string;
}

export default function ApexMixedChart({
    barData,
    lineData,
    title = "",
    width = "100%",
    height = 300,
    barColor = "#1E49E2",
    lineColor = "#FD349C",
    xLabel = "Category",
    yLabel = "Value",
    curveType = "smooth",
    legendPosition = "bottom",
    classes = "",
}: ApexMixedChartProps) {
    const { theme } = useTheme();
    const isDark = theme === "dark";

    const categorySet = new Set([
        ...Object.keys(barData.data),
        ...Object.keys(lineData.data),
    ]);
    const categories = Array.from(categorySet);
    const barSeries = categories.map((c) => barData.data[c] ?? 0);
    const lineSeries = categories.map((c) => lineData.data[c] ?? 0);


    const options: ApexOptions = {
        chart: {
            type: "bar",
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
        plotOptions: {
            bar: { borderRadius: 2, columnWidth: "50%" },
        },
        stroke: {
            curve: curveType,
            width: [0, 2],
        },
        dataLabels: { enabled: false },
        colors: [barColor, lineColor],
        series: [
            { name: barData.name, type: "bar", data: barSeries },
            { name: lineData.name, type: "line", data: lineSeries },
        ],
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
        tooltip: {
            shared: true,
            intersect: false,
        },
    };

    return (
        <div
            className={`relative w-full h-full ${classes}`}
            style={{ width, height }}
        >
            <Chart
                options={options}
                series={options.series!}
                type="bar"
                width="100%"
                height="100%"
            />
        </div>
    );
}
