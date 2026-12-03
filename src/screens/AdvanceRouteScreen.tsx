import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  FlatList, 
  Keyboard, 
  PermissionsAndroid, 
  Platform, 
  Image,
  ActivityIndicator,
  ScrollView,
  Alert,
  PanResponder,
  Animated
} from 'react-native';
import { 
  Map, 
  MapStyles, 
  SSMap, 
  GeoJSONSource,
  Layer,
  Camera,
  Marker,
  UserLocation,
  useCurrentPosition,
  type CameraRef,
  type SearchLocationDoc,
  type WhatHereResult,
  type LngLat,
} from "@sovereignsolutions/ssmap-react-native";

interface PlaceDetail {
  name: string;
  address: string;
  category: string;
  coordinates: string;
  point: LngLat;
  rawSearchDoc?: SearchLocationDoc;
  rawWhatHere?: WhatHereResult;
}

interface RouteStop {
  id: string;
  name: string;
  point: LngLat;
}

export const AdvanceRouteScreen = () => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchLocationDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPoint, setSelectedPoint] = useState<LngLat | null>(null);
  const [selectedItem, setSelectedItem] = useState<SearchLocationDoc | null>(null);
  const [placeDetail, setPlaceDetail] = useState<PlaceDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [locationGranted, setLocationGranted] = useState(false);
  const [showLocation, setShowLocation] = useState(true);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [isRouteMode, setIsRouteMode] = useState(false);
  const [stops, setStops] = useState<RouteStop[]>([]);
  const [routeLine, setRouteLine] = useState<number[][] | null>(null);
  const [routeType, setRouteType] = useState<'find' | 'optimize' | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);

  const searchInputRef = useRef<TextInput>(null);
  const cameraRef = useRef<CameraRef>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastApiCallTimeRef = useRef<number>(0);
  const apiQueuePromiseRef = useRef<Promise<void>>(Promise.resolve());
  const latestSelectedPointRef = useRef<LngLat | null>(null);

  // Track position when permission is granted and feature is turned on
  const currentPosition = useCurrentPosition({ enabled: locationGranted && showLocation });

  const hasCenteredInitialLocationRef = useRef(false);
  useEffect(() => {
    if (isMapReady && !hasCenteredInitialLocationRef.current && currentPosition?.coords) {
      hasCenteredInitialLocationRef.current = true;
      cameraRef.current?.jumpTo({
        center: [currentPosition.coords.longitude, currentPosition.coords.latitude],
        zoom: 12,
      });
    }
  }, [isMapReady, currentPosition]);

  useEffect(() => {
    async function requestLocationPermission() {
      if (Platform.OS === 'android') {
        try {
          const granted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
          );
          if (granted === PermissionsAndroid.RESULTS.GRANTED) {
            setLocationGranted(true);
          }
        } catch (err) {
          console.warn(err);
        }
      } else {
        setLocationGranted(true);
      }
    }
    requestLocationPermission();

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardVisible(false));

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleLocationPress = () => {
    if (!showLocation) {
      setShowLocation(true);
    } else {
      if (currentPosition?.coords) {
        cameraRef.current?.flyTo({
          center: [currentPosition.coords.longitude, currentPosition.coords.latitude],
          zoom: 14,
          duration: 1000,
        });
      }
    }
  };

  const handleTextChange = (text: string) => {
    setQuery(text);

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    const trimmed = text.trim();
    if (trimmed.length < 3) {
      setResults([]);
      setLoading(false);
      return;
    }

    searchTimeoutRef.current = setTimeout(async () => {
      try {
        setLoading(true);
        const result = await SSMap.search(trimmed);
        setResults(result.docs || []);
      } catch (err: any) {
        console.warn("Search Error:", err);
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 1000);
  };

  const handleSelectResult = (item: SearchLocationDoc) => {
    const lat = item.latitude || item.location?.latitude;
    const lng = item.longitude || item.location?.longitude;
    
    if (lat !== undefined && lng !== undefined) {
      const numLat = Number(lat);
      const numLng = Number(lng);
      const pos: LngLat = [numLng, numLat];
      const name = item.name || item.address || 'Selected Location';

      if (isRouteMode) {
        const newStop: RouteStop = {
          id: `stop-${Date.now()}-${stops.length}`,
          name,
          point: pos,
        };
        setStops(prev => [...prev, newStop]);
        setRouteLine(null);
        setQuery('');
        setResults([]);
        Keyboard.dismiss();

        cameraRef.current?.easeTo({
          center: pos,
          padding: { bottom: 320 },
          duration: 350,
        });
        return;
      }

      setSelectedPoint(pos);
      setSelectedItem(item);
      setQuery(name);

      const addr = [item.district, item.province]
        .filter((p): p is string => Boolean(p && String(p).trim().length > 0))
        .join(', ') || item.address || 'N/A';

      setPlaceDetail({
        name,
        address: addr,
        category: item.categorye || item.subcategorye || 'Location',
        coordinates: `${numLat.toFixed(4)}, ${numLng.toFixed(4)}`,
        point: pos,
        rawSearchDoc: item,
      });

      cameraRef.current?.easeTo({
        center: pos,
        zoom: 14,
        padding: { bottom: 240 },
        duration: 350,
      });
    }
    setResults([]);
    Keyboard.dismiss();
  };

  const safeWhatHere = (pos: [number, number]): Promise<WhatHereResult[]> => {
    const nextTask = apiQueuePromiseRef.current.then(async () => {
      const now = Date.now();
      const elapsed = now - lastApiCallTimeRef.current;
      const MIN_INTERVAL = 1100; // Server limit is 1s per call; 1.1s buffer prevents 429 rate limit
      if (elapsed < MIN_INTERVAL) {
        await new Promise(resolve => setTimeout(resolve, MIN_INTERVAL - elapsed));
      }
      lastApiCallTimeRef.current = Date.now();
      try {
        return await SSMap.whatHere(pos);
      } catch (err: any) {
        // If server still returns rate limit error, wait 1.2s and retry once
        await new Promise(resolve => setTimeout(resolve, 1200));
        lastApiCallTimeRef.current = Date.now();
        return await SSMap.whatHere(pos);
      }
    });

    // Ensure queue always continues even if a request throws
    apiQueuePromiseRef.current = nextTask.then(() => {}, () => {});
    return nextTask;
  };

  const handleMapPress = async (e: any) => {
    const coords = e?.geometry?.coordinates || e?.nativeEvent?.lngLat;
    if (!coords) return;
    
    const pos: LngLat = Array.isArray(coords) ? [coords[0], coords[1]] : [coords.lng, coords.lat];
    setSelectedItem(null);
    setResults([]);
    setQuery('');
    Keyboard.dismiss();

    if (isRouteMode) {
      // In route mode: map press adds a stop to the panel!
      const tempId = `stop-${Date.now()}-${stops.length}`;
      const tempStop: RouteStop = {
        id: tempId,
        name: 'Fetching location...',
        point: pos,
      };
      setStops(prev => [...prev, tempStop]);
      setRouteLine(null);
      setRouteType(null);

      try {
        const result = await safeWhatHere(pos as [number, number]);
        let title = '';
        if (Array.isArray(result) && result.length > 0) {
          const item: WhatHereResult = result[0];
          title = item.Road || item.Village || item.address || item.city || item.Tehsil || item.District || '';
        }
        setStops(prev => {
          const idx = prev.findIndex(s => s.id === tempId);
          const fallback = idx >= 0 ? `Stop ${idx + 1}` : 'Stop';
          return prev.map(s => s.id === tempId ? { ...s, name: title || fallback } : s);
        });
      } catch (err: any) {
        console.warn("WhatHere Error:", err);
        setStops(prev => {
          const idx = prev.findIndex(s => s.id === tempId);
          const fallback = idx >= 0 ? `Stop ${idx + 1}` : 'Stop';
          return prev.map(s => s.id === tempId ? { ...s, name: fallback } : s);
        });
      }
      return;
    }

    // Default mode: single pin inspection
    latestSelectedPointRef.current = pos;
    setSelectedPoint(pos);
    setDetailLoading(true);

    cameraRef.current?.easeTo({
      center: pos,
      padding: { bottom: 240 },
      duration: 350,
    });

    try {
      const result = await safeWhatHere(pos as [number, number]);
      // Discard if user tapped another point in the meantime
      if (latestSelectedPointRef.current !== pos) return;

      if (Array.isArray(result) && result.length > 0) {
        const item: WhatHereResult = result[0];
        const title = item.Road || item.Village || item.Tehsil || item.District || 'Dropped Pin';

        const parts = [
          item.Road,
          item.Village,
          item.Tehsil,
          item.District,
          item.State,
        ].filter((p): p is string => Boolean(p && p.trim().length > 0));

        let addrStr = parts.join(', ');
        if (item.PinCode?.Value) {
          addrStr += ` - ${item.PinCode.Value}`;
        }

        setPlaceDetail({
          name: title,
          address: addrStr || [item.District, item.State].filter(Boolean).join(', ') || 'N/A',
          category: 'N/A',
          coordinates: `${pos[1].toFixed(4)}, ${pos[0].toFixed(4)}`,
          point: pos,
          rawWhatHere: item,
        });
      } else {
        setPlaceDetail({
          name: 'Dropped Pin',
          address: 'No address found for this location',
          category: 'N/A',
          coordinates: `${pos[1].toFixed(4)}, ${pos[0].toFixed(4)}`,
          point: pos,
        });
      }
    } catch (err: any) {
      if (latestSelectedPointRef.current !== pos) return;
      console.warn("WhatHere Error:", err);
      setPlaceDetail({
        name: 'Dropped Pin',
        address: 'Error fetching address',
        category: 'N/A',
        coordinates: `${pos[1].toFixed(4)}, ${pos[0].toFixed(4)}`,
        point: pos,
      });
    } finally {
      if (latestSelectedPointRef.current === pos) {
        setDetailLoading(false);
      }
    }
  };

  const handleCreateRoute = () => {
    setIsRouteMode(true);
  };

  const handleAddToRoute = () => {
    if (placeDetail) {
      setIsRouteMode(true);
      const newStop: RouteStop = {
        id: `stop-${Date.now()}-${stops.length}`,
        name: placeDetail.name,
        point: placeDetail.point,
      };
      setStops(prev => [...prev, newStop]);
      setPlaceDetail(null);
      setSelectedPoint(null);
      setQuery('');
      setRouteLine(null);
      setRouteType(null);
    }
  };

  const fitRouteBounds = (coords: number[][]) => {
    if (!coords || coords.length === 0) return;
    let minLng = coords[0][0], maxLng = coords[0][0];
    let minLat = coords[0][1], maxLat = coords[0][1];
    for (const pt of coords) {
      if (pt[0] < minLng) minLng = pt[0];
      if (pt[0] > maxLng) maxLng = pt[0];
      if (pt[1] < minLat) minLat = pt[1];
      if (pt[1] > maxLat) maxLat = pt[1];
    }
    cameraRef.current?.fitBounds(
      [minLng, minLat, maxLng, maxLat],
      {
        padding: { top: 20, bottom: 360, left: 20, right: 20 },
        duration: 800,
        easing: 'ease',
      }
    );
  };

  const handleFindRoute = async (stopsList?: RouteStop[]) => {
    const activeStops = Array.isArray(stopsList) ? stopsList : stops;
    if (activeStops.length < 2) return;
    setRouteLoading(true);
    setRouteType('find');
    try {
      const points = activeStops.map(s => [s.point[0], s.point[1]] as [number, number]);
      const result = await SSMap.findRoute(points);
      if (result.routes && result.routes.length > 0) {
        const route = result.routes[0];
        if (route.geometry) {
          const decoded = SSMap.coordsDecode(route.geometry);
          setRouteLine(decoded);
          fitRouteBounds(decoded);
        } else {
          Alert.alert("Error", "No route geometry returned.");
        }
      } else {
        Alert.alert("Error", "No routes found.");
      }
    } catch (err: any) {
      Alert.alert("Route Error", err.message);
    } finally {
      setRouteLoading(false);
    }
  };

  const handleOptimizeRoute = async (stopsList?: RouteStop[]) => {
    const activeStops = Array.isArray(stopsList) ? stopsList : stops;
    if (activeStops.length <= 2) return;
    setRouteLoading(true);
    setRouteType('optimize');
    try {
      const points = activeStops.map(s => [s.point[0], s.point[1]] as [number, number]);
      const result = await SSMap.optimizeRoute(points);
      if (result.trips && result.trips.length > 0) {
        const trip = result.trips[0];
        if (trip.geometry) {
          const decoded = SSMap.coordsDecode(trip.geometry);
          setRouteLine(decoded);
          fitRouteBounds(decoded);
        } else {
          Alert.alert("Error", "No route geometry returned.");
        }
      } else {
        Alert.alert("Error", "No optimized routes found.");
      }
    } catch (err: any) {
      Alert.alert("Optimize Error", err.message);
    } finally {
      setRouteLoading(false);
    }
  };

  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const panY = useRef(new Animated.Value(0)).current;

  const stopsRef = useRef(stops);
  stopsRef.current = stops;

  const routeTypeRef = useRef(routeType);
  routeTypeRef.current = routeType;

  const hoverIndexRef = useRef<number | null>(null);
  const activeStopIdRef = useRef<string | null>(null);
  const panRespondersRef = useRef<{ [stopId: string]: ReturnType<typeof PanResponder.create> }>({});
  const rowShiftAnims = useRef<{ [stopId: string]: Animated.Value }>({});

  const scrollViewRef = useRef<ScrollView>(null);
  const scrollYRef = useRef<number>(0);
  const initialScrollYRef = useRef<number>(0);
  const lastDyRef = useRef<number>(0);

  const autoScrollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const autoScrollDirectionRef = useRef<'up' | 'down' | null>(null);

  const ROW_HEIGHT = 48;
  const MAX_VISIBLE_ROWS = 3;
  const MAX_SCROLL_HEIGHT = ROW_HEIGHT * MAX_VISIBLE_ROWS; // 144px

  const containerHeightRef = useRef<number>(MAX_SCROLL_HEIGHT);

  const getContainerHeight = () => {
    const contentH = stopsRef.current.length * ROW_HEIGHT;
    if (containerHeightRef.current && containerHeightRef.current > 0) {
      return Math.min(containerHeightRef.current, contentH);
    }
    return Math.min(MAX_SCROLL_HEIGHT, contentH);
  };

  useEffect(() => {
    return () => {
      if (autoScrollIntervalRef.current) {
        clearInterval(autoScrollIntervalRef.current);
      }
    };
  }, []);

  const animateRowShifts = (fromIndex: number, toIndex: number) => {
    const currentStops = stopsRef.current;
    currentStops.forEach((s, i) => {
      if (i === fromIndex) return;
      if (!rowShiftAnims.current[s.id]) {
        rowShiftAnims.current[s.id] = new Animated.Value(0);
      }
      let targetShift = 0;
      if (fromIndex < toIndex) {
        if (i > fromIndex && i <= toIndex) {
          targetShift = -ROW_HEIGHT;
        }
      } else if (fromIndex > toIndex) {
        if (i >= toIndex && i < fromIndex) {
          targetShift = ROW_HEIGHT;
        }
      }
      Animated.timing(rowShiftAnims.current[s.id], {
        toValue: targetShift,
        duration: 180,
        useNativeDriver: true,
      }).start();
    });
  };

  const stopAutoScroll = () => {
    if (autoScrollIntervalRef.current) {
      clearInterval(autoScrollIntervalRef.current);
      autoScrollIntervalRef.current = null;
    }
    autoScrollDirectionRef.current = null;
  };

  const startAutoScroll = (direction: 'up' | 'down') => {
    if (autoScrollDirectionRef.current === direction) return;
    stopAutoScroll();
    autoScrollDirectionRef.current = direction;

    autoScrollIntervalRef.current = setInterval(() => {
      const currentScroll = scrollYRef.current;
      const containerH = getContainerHeight();
      const maxScroll = Math.max(0, stopsRef.current.length * ROW_HEIGHT - containerH);
      const step = 6;
      const nextScroll = direction === 'down'
        ? Math.min(maxScroll, currentScroll + step)
        : Math.max(0, currentScroll - step);

      if (nextScroll !== currentScroll) {
        scrollYRef.current = nextScroll;
        scrollViewRef.current?.scrollTo({ y: nextScroll, animated: false });

        if (activeStopIdRef.current) {
          handleDragMove(activeStopIdRef.current, lastDyRef.current);
        }
      } else {
        stopAutoScroll();
      }
    }, 20);
  };

  const resetRowShifts = () => {
    Object.values(rowShiftAnims.current).forEach(anim => {
      anim.setValue(0);
    });
  };

  const handleDragMove = (stopId: string, dy: number) => {
    const currentStops = stopsRef.current;
    const fromIndex = currentStops.findIndex(s => s.id === stopId);
    if (fromIndex < 0) return;

    const scrollDelta = scrollYRef.current - initialScrollYRef.current;
    const totalDy = dy + scrollDelta;
    const containerH = getContainerHeight();

    // Clamped strictly to the list item bounds (slot 0 at top, last slot at bottom)
    const minDy = -fromIndex * ROW_HEIGHT;
    const maxDy = (currentStops.length - 1 - fromIndex) * ROW_HEIGHT;
    const clampedDy = Math.max(minDy, Math.min(maxDy, totalDy));

    panY.setValue(clampedDy);

    const target = Math.max(
      0,
      Math.min(currentStops.length - 1, fromIndex + Math.round(clampedDy / ROW_HEIGHT))
    );
    if (target !== hoverIndexRef.current) {
      hoverIndexRef.current = target;
      setHoverIndex(target);
      animateRowShifts(fromIndex, target);
    }

    // Check edge proximity for auto-scroll with directional intent
    const fingerYInContainer = fromIndex * ROW_HEIGHT - initialScrollYRef.current + ROW_HEIGHT / 2 + dy;
    const EDGE_THRESHOLD = 32;

    if (dy > 0 && fingerYInContainer > containerH - EDGE_THRESHOLD) {
      startAutoScroll('down');
    } else if (dy < 0 && fingerYInContainer < EDGE_THRESHOLD) {
      startAutoScroll('up');
    } else {
      stopAutoScroll();
    }
  };

  const getStopPanResponder = (stopId: string) => {
    if (!panRespondersRef.current[stopId]) {
      panRespondersRef.current[stopId] = PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dy) > 2,
        onMoveShouldSetPanResponderCapture: (_, gestureState) => Math.abs(gestureState.dy) > 2,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          activeStopIdRef.current = stopId;
          const currentStops = stopsRef.current;
          const fromIndex = currentStops.findIndex(s => s.id === stopId);
          if (fromIndex >= 0) {
            initialScrollYRef.current = scrollYRef.current;
            lastDyRef.current = 0;
            hoverIndexRef.current = fromIndex;
            setDraggingIndex(fromIndex);
            setHoverIndex(fromIndex);
            panY.setValue(0);
            resetRowShifts();
          }
        },
        onPanResponderMove: (_, gestureState) => {
          lastDyRef.current = gestureState.dy;
          handleDragMove(stopId, gestureState.dy);
        },
        onPanResponderRelease: () => {
          stopAutoScroll();
          const currentStops = stopsRef.current;
          const fromIndex = currentStops.findIndex(s => s.id === stopId);
          if (fromIndex >= 0) {
            const toIndex = hoverIndexRef.current !== null ? hoverIndexRef.current : fromIndex;
            if (fromIndex !== toIndex) {
              const nextList = [...currentStops];
              const [item] = nextList.splice(fromIndex, 1);
              nextList.splice(toIndex, 0, item);
              setStops(nextList);

              // Recalculate route if findroute or optimize was previously executed or route is active
              if (routeTypeRef.current === 'optimize') {
                if (nextList.length > 2) {
                  handleOptimizeRoute(nextList);
                } else if (nextList.length === 2) {
                  handleFindRoute(nextList);
                } else {
                  setRouteLine(null);
                  setRouteType(null);
                }
              } else if (routeTypeRef.current === 'find') {
                if (nextList.length >= 2) {
                  handleFindRoute(nextList);
                } else {
                  setRouteLine(null);
                  setRouteType(null);
                }
              } else if (routeLine && nextList.length >= 2) {
                handleFindRoute(nextList);
              }
            }
          }
          resetRowShifts();
          panY.setValue(0);
          activeStopIdRef.current = null;
          hoverIndexRef.current = null;
          setDraggingIndex(null);
          setHoverIndex(null);
        },
        onPanResponderTerminate: () => {
          stopAutoScroll();
          resetRowShifts();
          panY.setValue(0);
          activeStopIdRef.current = null;
          hoverIndexRef.current = null;
          setDraggingIndex(null);
          setHoverIndex(null);
        },
      });
    }
    return panRespondersRef.current[stopId];
  };

  const handleRemoveStop = (index: number) => {
    const stopToRemove = stops[index];
    if (stopToRemove) {
      delete panRespondersRef.current[stopToRemove.id];
      delete rowShiftAnims.current[stopToRemove.id];
    }
    const nextStops = stops.filter((_, i) => i !== index);
    setStops(nextStops);

    if (routeTypeRef.current === 'optimize') {
      if (nextStops.length > 2) {
        handleOptimizeRoute(nextStops);
      } else if (nextStops.length === 2) {
        handleFindRoute(nextStops);
      } else {
        setRouteLine(null);
        setRouteType(null);
      }
    } else if (routeTypeRef.current === 'find') {
      if (nextStops.length >= 2) {
        handleFindRoute(nextStops);
      } else {
        setRouteLine(null);
        setRouteType(null);
      }
    } else {
      setRouteLine(null);
      setRouteType(null);
    }
  };

  const handleClearAllStops = () => {
    panRespondersRef.current = {};
    rowShiftAnims.current = {};
    setStops([]);
    setRouteLine(null);
    setRouteType(null);
  };

  const handleCloseRouteMode = () => {
    handleClearAllStops();
    setIsRouteMode(false);
  };

  const handleClearSearch = () => {
    setQuery('');
    setResults([]);
    setSelectedItem(null);
    setPlaceDetail(null);
    setSelectedPoint(null);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
  };

  const cardTranslateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isRouteMode || placeDetail) {
      cardTranslateY.setValue(0);
    }
  }, [isRouteMode, placeDetail]);

  const handleClosePrompt = () => {
    setIsRouteMode(false);
  };

  const handleCloseDetail = () => {
    setPlaceDetail(null);
    setSelectedPoint(null);
    setSelectedItem(null);
  };

  const onDismissPromptRef = useRef<() => void>(handleClosePrompt);
  const onDismissRouteRef = useRef<() => void>(handleCloseRouteMode);
  const onDismissDetailRef = useRef<() => void>(handleCloseDetail);

  onDismissPromptRef.current = handleClosePrompt;
  onDismissRouteRef.current = handleCloseRouteMode;
  onDismissDetailRef.current = handleCloseDetail;

  const createCardDragPanResponder = (onDismiss: () => void) => {
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return gestureState.dy > 2 && Math.abs(gestureState.dy) > Math.abs(gestureState.dx);
      },
      onMoveShouldSetPanResponderCapture: (_, gestureState) => {
        return gestureState.dy > 2 && Math.abs(gestureState.dy) > Math.abs(gestureState.dx);
      },
      onPanResponderGrant: () => {
        cardTranslateY.stopAnimation();
      },
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          cardTranslateY.setValue(gestureState.dy);
        } else {
          cardTranslateY.setValue(0);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > 80 || (gestureState.dy > 20 && gestureState.vy > 0.5)) {
          Animated.timing(cardTranslateY, {
            toValue: 600,
            duration: 180,
            useNativeDriver: true,
          }).start(() => {
            onDismiss();
            setTimeout(() => {
              cardTranslateY.setValue(0);
            }, 100);
          });
        } else {
          Animated.spring(cardTranslateY, {
            toValue: 0,
            bounciness: 4,
            useNativeDriver: true,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(cardTranslateY, {
          toValue: 0,
          bounciness: 4,
          useNativeDriver: true,
        }).start();
      },
    });
  };

  const promptPanResponder = useMemo(
    () => createCardDragPanResponder(() => onDismissPromptRef.current()),
    []
  );
  const routePanResponder = useMemo(
    () => createCardDragPanResponder(() => onDismissRouteRef.current()),
    []
  );
  const detailPanResponder = useMemo(
    () => createCardDragPanResponder(() => onDismissDetailRef.current()),
    []
  );

  const routeGeoJson: any = routeLine ? {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: routeLine },
      properties: {},
    }]
  } : null;

  return (
    <View style={styles.container}>
      {/* Top Search Bar */}
      <View style={styles.searchBar}>
        <View style={styles.searchBox}>
          <TextInput
            ref={searchInputRef}
            style={styles.searchInput}
            placeholder="Search"
            placeholderTextColor="#94a3b8"
            value={query}
            onChangeText={handleTextChange}
            returnKeyType="search"
            autoCorrect={false}
          />
          {loading ? (
            <ActivityIndicator size="small" color="#0066FF" style={styles.searchIcon} />
          ) : query.length > 0 ? (
            <TouchableOpacity 
              onPress={handleClearSearch}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.searchClearBtn}
            >
              <Text style={styles.searchClearText}>✕</Text>
            </TouchableOpacity>
          ) : (
            <Image 
              source={require('../assets/ic-search.png')} 
              style={styles.searchIcon} 
            />
          )}
        </View>
      </View>

      <View style={styles.mapContainer}>
        <Map 
          style={styles.map} 
          mapStyle={MapStyles.BRIGHT} 
          compass={true}
          onPress={handleMapPress}
          onDidFinishLoadingStyle={() => setIsMapReady(true)}
        >
          <Camera ref={cameraRef} initialViewState={{ center: [77.2090, 28.6139], zoom: 11 }} />
          {locationGranted && showLocation && <UserLocation accuracy heading/>}
          
          {/* Route Polyline Layer */}
          {routeGeoJson && (
            <GeoJSONSource id="route-line-source" data={routeGeoJson}>
              <Layer
                id="route-line-layer"
                key={`route-line-layer-${routeType}`}
                type="line"
                paint={{
                  'line-color': routeType === 'optimize' ? '#10B981' : '#0066FF',
                  'line-width': 5,
                }}
              />
            </GeoJSONSource>
          )}

          {/* Single Marker (Non-Route Mode) */}
          {!isRouteMode && selectedPoint && (
            <Marker
              key={`search-marker-${selectedPoint[0]}-${selectedPoint[1]}`}
              id="search-result-marker"
              lngLat={selectedPoint}
              anchor="bottom"
            >
              <Image 
                source={require('../assets/pin-red.png')} 
                style={styles.markerImage} 
              />
            </Marker>
          )}

          {/* Numbered Stops Markers (Route Mode) */}
          {isRouteMode && stops.map((stop, index) => (
            <Marker
              key={`stop-marker-${stop.id}`}
              id={`stop-marker-${stop.id}`}
              lngLat={stop.point}
              anchor="center"
            >
              <View style={styles.mapStopBadge}>
                <Text style={styles.mapStopBadgeText}>{index + 1}</Text>
              </View>
            </Marker>
          ))}
        </Map>
        
        {/* Floating Location Button */}
        <TouchableOpacity 
          style={[
            styles.fab,
            !isKeyboardVisible && (isRouteMode || (placeDetail && results.length === 0)) && styles.fabWithDetail,
          ]} 
          onPress={handleLocationPress}
          activeOpacity={0.8}
        >
          <Image 
            source={require('../assets/icons/ic-menu-mylocation.png')} 
            style={styles.fabIcon} 
          />
        </TouchableOpacity>

        {/* Search Results Dropdown */}
        {results.length > 0 && (
          <View style={styles.resultsContainer}>
            <FlatList
              data={results}
              keyExtractor={(item, index) => index.toString()}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <TouchableOpacity 
                  style={styles.resultItem} 
                  onPress={() => handleSelectResult(item)}
                  activeOpacity={0.7}
                >
                  <Image 
                    source={require('../assets/ic-point.png')} 
                    style={styles.resultIcon} 
                  />
                  <Text style={styles.resultTitle} numberOfLines={2}>
                    {item.name || item.address}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>
        )}

        {/* Bottom "Create route" Button */}
        {!isRouteMode && !placeDetail && !isKeyboardVisible && (
          <TouchableOpacity 
            style={styles.bottomButton} 
            activeOpacity={0.85}
            onPress={handleCreateRoute}
          >
            <Image 
              source={require('../assets/ic-adv-route.png')} 
              style={styles.bottomButtonIcon} 
            />
            <Text style={styles.bottomButtonText}>Create route</Text>
          </TouchableOpacity>
        )}

        {/* Create Route Empty Prompt Card */}
        {isRouteMode && stops.length === 0 && !isKeyboardVisible && (
          <Animated.View 
            style={[
              styles.promptCard,
              { transform: [{ translateY: cardTranslateY }] },
            ]}
          >
            <View 
              style={styles.dragHandleContainer}
              hitSlop={{ top: 12, bottom: 8, left: 20, right: 20 }}
              {...promptPanResponder.panHandlers}
            >
              <View style={styles.dragHandle} />
            </View>
            <TouchableOpacity 
              style={styles.promptCloseBtn} 
              onPress={handleClosePrompt}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.promptCloseText}>✕</Text>
            </TouchableOpacity>
            <Image 
              source={require('../assets/ic-adv-route.png')} 
              style={styles.promptIcon} 
            />
            <Text style={styles.promptText}>
              Select two locations on the map or search{'\n'}for a place to create a route.
            </Text>
          </Animated.View>
        )}

        {/* Route Stops Panel Bottom Sheet */}
        {isRouteMode && stops.length > 0 && !isKeyboardVisible && (
          <Animated.View 
            style={[
              styles.routeCard,
              { transform: [{ translateY: cardTranslateY }] },
            ]}
          >
            <View 
              style={styles.dragHandleContainer}
              hitSlop={{ top: 12, bottom: 8, left: 20, right: 20 }}
              {...routePanResponder.panHandlers}
            >
              <View style={styles.dragHandle} />
            </View>
            
            <View style={styles.routeHeaderRow}>
              <Text style={styles.routeTitle}>
                Route <Text style={styles.routeCountText}>({stops.length} {stops.length === 1 ? 'stop' : 'stops'})</Text>
              </Text>
              <TouchableOpacity 
                style={styles.routeCloseBtn} 
                onPress={handleCloseRouteMode}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.7}
              >
                <Text style={styles.routeCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.stopsContainer}>
              <ScrollView 
                ref={scrollViewRef}
                style={styles.stopsScroll} 
                bounces={false}
                scrollEnabled={draggingIndex === null}
                onScroll={(e) => {
                  scrollYRef.current = e.nativeEvent.contentOffset.y;
                }}
                scrollEventThrottle={16}
                onLayout={(e) => {
                  const h = e.nativeEvent.layout.height;
                  if (h > 0) containerHeightRef.current = h;
                }}
              >
                {stops.map((stop, index) => {
                  const isDragging = draggingIndex === index;
                  if (!rowShiftAnims.current[stop.id]) {
                    rowShiftAnims.current[stop.id] = new Animated.Value(0);
                  }
                  const rowTranslateY = isDragging ? panY : rowShiftAnims.current[stop.id];

                  let displayBadge = index + 1;
                  if (isDragging && hoverIndex !== null) {
                    displayBadge = hoverIndex + 1;
                  } else if (draggingIndex !== null && hoverIndex !== null) {
                    if (draggingIndex < hoverIndex && index > draggingIndex && index <= hoverIndex) {
                      displayBadge = index;
                    } else if (draggingIndex > hoverIndex && index >= hoverIndex && index < draggingIndex) {
                      displayBadge = index + 2;
                    }
                  }

                  return (
                    <Animated.View 
                      key={stop.id} 
                      style={[
                        styles.stopRow, 
                        index === stops.length - 1 && styles.stopRowLast,
                        isDragging && styles.stopRowDragging,
                        { transform: [{ translateY: rowTranslateY }] },
                      ]}
                    >
                      <View style={styles.stopBadge}>
                        <Text style={styles.stopBadgeText}>{displayBadge}</Text>
                      </View>
                      <Text style={styles.stopName} numberOfLines={1}>{stop.name}</Text>
                      <View style={styles.stopActions}>
                        <View 
                          style={styles.reorderHandle} 
                          {...getStopPanResponder(stop.id).panHandlers}
                        >
                          <Image 
                            source={require('../assets/ic-menu.png')} 
                            style={styles.reorderIcon}
                            resizeMode="contain"
                          />
                        </View>
                        <TouchableOpacity 
                          style={styles.stopActionBtn} 
                          onPress={() => handleRemoveStop(index)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Image 
                            source={require('../assets/ic-delete-bin.png')} 
                            style={styles.deleteIcon}
                            resizeMode="contain"
                          />
                        </TouchableOpacity>
                      </View>
                    </Animated.View>
                  );
                })}
              </ScrollView>
            </View>

            <View style={styles.stopsFooterRow}>
              <TouchableOpacity 
                style={styles.addStopsBtn} 
                onPress={() => searchInputRef.current?.focus()}
                activeOpacity={0.7}
              >
                <Text style={styles.addStopsText}>+ Add stops</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.clearAllBtn} 
                onPress={handleClearAllStops}
                activeOpacity={0.7}
              >
                <Text style={styles.clearAllText}>Clear all</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.routeActionsRow}>
              <TouchableOpacity 
                style={[
                  styles.optimizeBtn, 
                  stops.length <= 2 && styles.optimizeBtnDisabled
                ]}
                disabled={stops.length <= 2 || routeLoading}
                onPress={handleOptimizeRoute}
                activeOpacity={0.8}
              >
                {routeLoading && routeType === 'optimize' ? (
                  <ActivityIndicator size="small" color="#0066FF" />
                ) : (
                  <Text 
                    style={[
                      styles.optimizeBtnText, 
                      stops.length <= 2 && styles.optimizeBtnTextDisabled
                    ]}
                  >
                    Optimize
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity 
                style={[
                  styles.findRouteBtn, 
                  stops.length < 2 && styles.findRouteBtnDisabled
                ]}
                disabled={stops.length < 2 || routeLoading}
                onPress={handleFindRoute}
                activeOpacity={0.8}
              >
                {routeLoading && routeType === 'find' ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text 
                    style={[
                      styles.findRouteBtnText, 
                      stops.length < 2 && styles.findRouteBtnTextDisabled
                    ]}
                  >
                    Find route
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}

        {/* Selected Item Details Bottom Sheet Card */}
        {!isRouteMode && placeDetail && results.length === 0 && !isKeyboardVisible && (
          <Animated.View 
            style={[
              styles.detailCard,
              { transform: [{ translateY: cardTranslateY }] },
            ]}
          >
            <View 
              style={styles.dragHandleContainer}
              hitSlop={{ top: 12, bottom: 8, left: 20, right: 20 }}
              {...detailPanResponder.panHandlers}
            >
              <View style={styles.dragHandle} />
            </View>
            <Text style={styles.detailTitle}>{placeDetail.name}</Text>
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Address</Text>
              <Text style={styles.detailValue}>
                {detailLoading ? 'Fetching address...' : placeDetail.address}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Category</Text>
              <Text style={styles.detailValue}>{placeDetail.category}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Coordinates</Text>
              <Text style={styles.detailValue}>{placeDetail.coordinates}</Text>
            </View>

            <TouchableOpacity 
              style={styles.addToRouteButton} 
              activeOpacity={0.85}
              onPress={handleAddToRoute}
            >
              <Image 
                source={require('../assets/ic-adv-route.png')} 
                style={styles.addToRouteIcon} 
              />
              <Text style={styles.addToRouteText}>Add to route</Text>
            </TouchableOpacity>
          </Animated.View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { 
    flex: 1,
    backgroundColor: '#ffffff',
  },
  mapContainer: { 
    flex: 1,
  },
  map: { 
    flex: 1,
  },
  searchBar: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
    zIndex: 10,
    elevation: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    height: 44,
    fontSize: 15,
    color: '#1e293b',
    paddingVertical: 0,
  },
  searchIcon: {
    width: 20,
    height: 20,
    tintColor: '#64748b',
    resizeMode: 'contain',
    marginLeft: 8,
  },
  resultsContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    maxHeight: 260,
    backgroundColor: '#ffffff',
    zIndex: 100,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  resultIcon: {
    width: 18,
    height: 18,
    tintColor: '#94a3b8',
    resizeMode: 'contain',
    marginRight: 12,
  },
  resultTitle: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '400',
    lineHeight: 20,
  },
  searchClearBtn: {
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchClearText: {
    fontSize: 16,
    color: '#64748b',
    fontWeight: '500',
  },
  dragHandleContainer: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 0,
    paddingBottom: 16,
  },
  dragHandle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#cbd5e1',
    alignSelf: 'center',
  },
  detailCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingTop: 12,
    paddingHorizontal: 20,
    paddingBottom: 28,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  detailTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    marginBottom: 10,
    alignItems: 'flex-start',
  },
  detailLabel: {
    width: 95,
    fontSize: 14,
    color: '#929DA8',
    fontWeight: '400',
  },
  detailValue: {
    flex: 1,
    fontSize: 14,
    color: '#243B51',
    fontWeight: '400',
  },
  addToRouteButton: {
    marginTop: 18,
    height: 48,
    backgroundColor: '#0066FF',
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  addToRouteIcon: {
    width: 20,
    height: 20,
    tintColor: '#ffffff',
    resizeMode: 'contain',
    marginRight: 8,
  },
  addToRouteText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    bottom: 90,
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  fabWithDetail: {
    bottom: 360,
  },
  fabActive: {
    borderColor: '#0066FF',
    borderWidth: 1.5,
  },
  fabIcon: {
    width: 22,
    height: 22,
    resizeMode: 'contain',
    tintColor: '#1e293b',
  },
  fabIconActive: {
    tintColor: '#0066FF',
  },
  markerImage: {
    width: 24,
    height: 32,
    resizeMode: 'contain',
  },
  bottomButton: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    height: 50,
    backgroundColor: '#0066FF',
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  bottomButtonIcon: {
    width: 22,
    height: 22,
    tintColor: '#ffffff',
    resizeMode: 'contain',
    marginRight: 8,
  },
  bottomButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  promptCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingTop: 12,
    paddingHorizontal: 24,
    paddingBottom: 36,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: -3 },
    elevation: 8,
    alignItems: 'center',
  },
  promptIcon: {
    width: 38,
    height: 38,
    tintColor: '#94a3b8',
    resizeMode: 'contain',
    marginTop: 6,
    marginBottom: 16,
  },
  promptText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1c314f',
    textAlign: 'center',
    lineHeight: 22,
  },
  promptCloseBtn: {
    position: 'absolute',
    top: 14,
    right: 18,
    padding: 6,
    zIndex: 10,
  },
  promptCloseText: {
    fontSize: 16,
    color: '#94a3b8',
    fontWeight: '600',
  },
  fabWithPrompt: {
    bottom: 185,
  },
  mapStopBadge: {
    width: 25,
    height: 25,
    borderRadius: 15,
    backgroundColor: '#0066FF',
    justifyContent: 'center',
    alignItems: 'center',
    borderColor: '#ffffff',
    borderWidth: 2,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
  mapStopBadgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  routeCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingTop: 12,
    paddingHorizontal: 20,
    paddingBottom: 28,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  routeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  routeCloseBtn: {
    padding: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  routeCloseText: {
    fontSize: 18,
    color: '#0F172A',
    fontWeight: '500',
    lineHeight: 20,
  },
  routeTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  routeCountText: {
    fontSize: 14,
    fontWeight: '400',
    color: '#475569',
  },
  stopsContainer: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    backgroundColor: '#ffffff',
    overflow: 'hidden',
    marginBottom: 12,
  },
  stopsScroll: {
    maxHeight: 144, // 3 items * 48px
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    height: 48,
    backgroundColor: '#ffffff',
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  stopRowDragging: {
    backgroundColor: '#EFF6FF',
    zIndex: 999,
    elevation: 8,
    borderRadius: 6,
    shadowColor: '#0066FF',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  stopRowHoverTarget: {
    backgroundColor: '#F0F9FF',
    borderLeftColor: '#0066FF',
  },
  stopRowLast: {
    borderBottomWidth: 0,
  },
  stopBadge: {
    width: 22,
    height: 22,
    borderRadius: 15,
    backgroundColor: '#0066FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  stopBadgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  stopName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    marginRight: 8,
  },
  stopActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reorderHandle: {
    paddingVertical: 6,
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stopActionBtn: {
    padding: 4,
    marginLeft: 6,
  },
  reorderIcon: {
    width: 20,
    height: 20,
    tintColor: '#64748B',
  },
  deleteIcon: {
    width: 20,
    height: 20,
    tintColor: '#64748B',
  },
  stopsFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 2,
  },
  addStopsBtn: {
    paddingVertical: 4,
  },
  addStopsText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0066FF',
  },
  clearAllBtn: {
    paddingVertical: 4,
  },
  clearAllText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0066FF',
  },
  routeActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  optimizeBtn: {
    flex: 1,
    height: 48,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#0066FF',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  optimizeBtnDisabled: {
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  optimizeBtnText: {
    color: '#0066FF',
    fontSize: 15,
    fontWeight: '600',
  },
  optimizeBtnTextDisabled: {
    color: '#94A3B8',
  },
  findRouteBtn: {
    flex: 1,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#0066FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  findRouteBtnDisabled: {
    backgroundColor: '#CBD5E1',
  },
  findRouteBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  findRouteBtnTextDisabled: {
    color: '#FFFFFF',
  },
});
