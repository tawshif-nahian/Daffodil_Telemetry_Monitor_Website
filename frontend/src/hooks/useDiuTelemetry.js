/**
 * What it does: Manages strictly segregated per-device telemetry, packet counts, and live confirmation timers.
 * Who uses it: Imported by `frontend/src/pages/LandingPage.jsx`.
 * What it talks to: Calls `diuTelemetryService.js` (`Page -> Hook -> Service -> VPS/Supabase`) and simulation generators offline.
 */

import { useState, useEffect, useMemo } from "react";
import {
  getInitialFallbackBundle,
  fetchInitialDiuTelemetry,
  fetchDeviceHistoryRange,
  subscribeToDiuTelemetry,
} from "../services/diuTelemetryService";
import { createDevice1Reading } from "../data/device1FallbackData";
import { createDevice2Reading } from "../data/device2FallbackData";
import { createDevice3Reading } from "../data/device3FallbackData";

export function useDiuTelemetry() {
  const initialBundle = useMemo(() => getInitialFallbackBundle(), []);

  const [isLiveDbConnected, setIsLiveDbConnected] = useState(
    initialBundle.isLiveDbConnected
  );
  const [dataSource, setDataSource] = useState(initialBundle.dataSource);
  const [devices, setDevices] = useState(initialBundle.devices);
  const [latestReadings, setLatestReadings] = useState(
    initialBundle.latestReadings
  );
  const [historyByDevice, setHistoryByDevice] = useState(
    initialBundle.historyByDevice
  );
  const [packetCountByDevice, setPacketCountByDevice] = useState(
    initialBundle.packetCountsByDevice
  );
  const [isReceivingLiveByDevice, setIsReceivingLiveByDevice] = useState({
    "DIU-DEV-01": false,
    "DIU-DEV-02": false,
    "DIU-DEV-03": false,
  });
  const [justReceivedByDevice, setJustReceivedByDevice] = useState({
    "DIU-DEV-01": false,
    "DIU-DEV-02": false,
    "DIU-DEV-03": false,
  });
  const [selectedDeviceCode, setSelectedDeviceCode] = useState("DIU-DEV-01");
  const [selectedRange, setSelectedRange] = useState("live");
  const [rangeState, setRangeState] = useState({
    key: "",
    points: [],
    totalInRange: 0,
  });

  useEffect(() => {
    let isMounted = true;
    let unsubscribe = () => {};
    let simTimer = null;
    const pulseTimers = {};
    const liveTimers = {};
    let tickCount = 20;

    async function init() {
      const result = await fetchInitialDiuTelemetry();
      if (!isMounted) return;

      setIsLiveDbConnected(result.isLiveDbConnected);
      setDataSource(result.dataSource || "preview");
      setDevices(result.devices);
      setLatestReadings(result.latestReadings);
      setHistoryByDevice(result.historyByDevice);
      setPacketCountByDevice(result.packetCountsByDevice || {});

      if (result.isLiveDbConnected) {
        unsubscribe = subscribeToDiuTelemetry((newPoint, devicePacketCount) => {
          if (!isMounted) return;
          const code = newPoint.device_code;

          setLatestReadings((prev) => ({ ...prev, [code]: newPoint }));
          setHistoryByDevice((prev) => ({
            ...prev,
            [code]: [...(prev[code] || []).slice(-19), newPoint],
          }));
          setPacketCountByDevice((prev) => ({
            ...prev,
            [code]:
              typeof devicePacketCount === "number"
                ? devicePacketCount
                : (prev[code] || 0) + 1,
          }));
          setIsReceivingLiveByDevice((prev) => ({ ...prev, [code]: true }));
          setJustReceivedByDevice((prev) => ({ ...prev, [code]: true }));

          if (pulseTimers[code]) clearTimeout(pulseTimers[code]);
          pulseTimers[code] = setTimeout(() => {
            if (isMounted) {
              setJustReceivedByDevice((prev) => ({ ...prev, [code]: false }));
            }
          }, 4000);

          if (liveTimers[code]) clearTimeout(liveTimers[code]);
          liveTimers[code] = setTimeout(() => {
            if (isMounted) {
              setIsReceivingLiveByDevice((prev) => ({ ...prev, [code]: false }));
            }
          }, 65000);
        });
      } else {
        // Local 3-second simulated tick when VPS API / Supabase keys are not supplied
        simTimer = setInterval(() => {
          tickCount += 1;
          const timeLabel = new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          });
          const p1 = { ...createDevice1Reading(tickCount), time: timeLabel };
          const p2 = { ...createDevice2Reading(tickCount), time: timeLabel };
          const p3 = { ...createDevice3Reading(tickCount), time: timeLabel };

          setLatestReadings({
            "DIU-DEV-01": p1,
            "DIU-DEV-02": p2,
            "DIU-DEV-03": p3,
          });
          setHistoryByDevice((prev) => ({
            "DIU-DEV-01": [...(prev["DIU-DEV-01"] || []).slice(-19), p1],
            "DIU-DEV-02": [...(prev["DIU-DEV-02"] || []).slice(-19), p2],
            "DIU-DEV-03": [...(prev["DIU-DEV-03"] || []).slice(-19), p3],
          }));
        }, 3000);
      }
    }

    init();

    return () => {
      isMounted = false;
      unsubscribe();
      if (simTimer) clearInterval(simTimer);
      Object.values(pulseTimers).forEach((t) => clearTimeout(t));
      Object.values(liveTimers).forEach((t) => clearTimeout(t));
    };
  }, []);

  const targetRangeKey = `${selectedDeviceCode}:${selectedRange}`;

  useEffect(() => {
    let cancelled = false;
    if (selectedRange === "live" || !isLiveDbConnected) {
      return () => {
        cancelled = true;
      };
    }

    fetchDeviceHistoryRange(selectedDeviceCode, selectedRange).then((res) => {
      if (cancelled) return;
      setRangeState({
        key: targetRangeKey,
        points: res.points || [],
        totalInRange: res.totalInRange || 0,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [selectedDeviceCode, selectedRange, isLiveDbConnected, targetRangeKey]);

  const isLoadingRange =
    isLiveDbConnected &&
    selectedRange !== "live" &&
    rangeState.key !== targetRangeKey;
  const rangeHistory =
    rangeState.key === targetRangeKey ? rangeState.points : [];
  const rangeTotalCount =
    rangeState.key === targetRangeKey ? rangeState.totalInRange : 0;

  return {
    isLiveDbConnected,
    dataSource,
    devices,
    latestReadings,
    historyByDevice,
    packetCountByDevice,
    isReceivingLiveByDevice,
    justReceivedByDevice,
    selectedDeviceCode,
    setSelectedDeviceCode,
    selectedRange,
    setSelectedRange,
    rangeHistory,
    rangeTotalCount,
    isLoadingRange,
  };
}
