"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import type { ApexOptions } from "apexcharts";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export interface ApexDonutChartProps {
    data: Record<string, number>;
    title?: string;
    width?: number | string;
    height?: number | string;
    colors?: string[];
    legendPosition?: "top" | "right" | "bottom" | "left";
    donut?: boolean;
    donutSize?: string;
    showDataLabels?: boolean;
    classes?: string;
}

export default function DonutChart({
    data,
    title = "",
    width = "100%",
    height = 300,
    colors,
    legendPosition = "bottom",
    donut = false,
    donutSize = "65%",
    showDataLabels = true,
    classes = "",
}: ApexDonutChartProps) {
    const { theme } = useTheme();
    const isDark = theme === "dark";

    const labels = Object.keys(data);
    const series = labels.map((lbl) => data[lbl]);

    const defaultColors = [
        "#1E49E2",
        "#f59e0b",
        "#10b981",
        "#ef4444",
        "#7213EA",
        "#FD349C",
    ];

    const sliceColors = colors?.length ? colors : defaultColors;

    const options: ApexOptions = {
        chart: {
            type: "donut",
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
        labels,
        colors: sliceColors,
        plotOptions: {
            pie: {
                donut: {
                    size: donutSize,
                },
            },
        },
        legend: {
            position: legendPosition,
        },
        dataLabels: {
            enabled: showDataLabels,
        },
    };

    return (
        <div
            className={`relative w-full h-full ${classes}`}
            style={{ width, height }}
        >
            <Chart
                options={options}
                series={series}
                type={donut ? "donut" : "pie"}
                width="100%"
                height="100%"
            />
        </div>
    );
}
