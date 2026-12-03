import React, { useState, useEffect, useRef } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  ActivityIndicator, 
  PermissionsAndroid, 
  Platform,
  Image,
  Dimensions,
} from 'react-native';
import { 
  Map, 
  MapStyles, 
  SSMap,
  Camera,
  UserLocation,
  Marker,
  useCurrentPosition,
  type CameraRef,
  type WhatHereResult,
  type LngLat,
} from "@sovereignsolutions/ssmap-react-native";

export const WhatHereScreen = () => {
  const [point, setPoint] = useState<LngLat | null>(null);
  const [address, setAddress] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [popupVisible, setPopupVisible] = useState(true);
  const [locationGranted, setLocationGranted] = useState(false);
  const [showLocation, setShowLocation] = useState(false);

  const cameraRef = useRef<CameraRef>(null);

  // Track position when permission is granted and feature is turned on
  const currentPosition = useCurrentPosition({ enabled: locationGranted && showLocation });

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

  const handlePress = async (e: any) => {
    const coords = e?.geometry?.coordinates || e?.nativeEvent?.lngLat;
    if (coords) {
      const pos: LngLat = Array.isArray(coords) ? [coords[0], coords[1]] : [coords.lng, coords.lat];
      setPoint(pos);
      setLoading(true);
      setAddress('Fetching address...');
      setPopupVisible(true);

      // Auto-pan camera so the marker and infoWindow are comfortably in view
      cameraRef.current?.easeTo({
        center: pos,
        duration: 350,
      });
      
      try {
        const result = await SSMap.whatHere(pos as [number, number]);
        if (Array.isArray(result) && result.length > 0) {
          const item: WhatHereResult = result[0];
          const parts = [
            item.Road,
            item.Village,
            item.Tehsil,
            item.District,
            item.State,
            item.Country,
          ].filter((p): p is string => Boolean(p && p.trim().length > 0));

          let addrStr = parts.join(', ');
          if (item.PinCode?.Value) {
            addrStr += ` - ${item.PinCode.Value}`;
          }
          setAddress(addrStr || 'Unknown address');
        } else {
          setAddress('No address found for this location');
        }
      } catch (err: any) {
        setAddress(`Error: ${err.message}`);
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <View style={styles.container}>
      <Map 
        style={styles.map} 
        mapStyle={MapStyles.BRIGHT}
        compass={true}
        onPress={handlePress}
      >
        <Camera ref={cameraRef} initialViewState={{ center: [77.2090, 28.6139], zoom: 11 }} />
        {locationGranted && showLocation && <UserLocation />}
        {point && (
          <Marker
            key={`point-${point[0]}-${point[1]}`}
            id="what-here-point"
            lngLat={point}
            anchor="bottom"
          >
            <View style={styles.markerContainer}>
              {/* InfoWindow popup floating directly above the pin */}
              {popupVisible && (
                <View style={styles.calloutBubble}>
                  {loading ? (
                    <View style={styles.calloutLoading}>
                      <ActivityIndicator size="small" color="#007AFF" />
                      <Text style={styles.calloutLoadingText}>Searching...</Text>
                    </View>
                  ) : (
                    <Text style={styles.calloutAddressText}>{address}</Text>
                  )}
                  {/* Downward pointing triangle tip */}
                  <View style={styles.bubbleTip} />
                </View>
              )}

              {/* 32x32 Marker Pin (tap toggles infoWindow) */}
              <TouchableOpacity 
                activeOpacity={0.8} 
                onPress={() => {
                  setPopupVisible(prev => {
                    const next = !prev;
                    if (next && point) {
                      cameraRef.current?.easeTo({ center: point, duration: 350 });
                    }
                    return next;
                  });
                }}
                style={styles.markerHitbox}
              >
                <Image 
                  source={require('../assets/marker-place-question.png')} 
                  style={styles.markerImage} 
                />
              </TouchableOpacity>
            </View>
          </Marker>
        )}
      </Map>
      {!point && (
        <View style={styles.instructionBanner} pointerEvents="none">
          <Text style={styles.instructionText}>Tap anywhere on the map</Text>
        </View>
      )}
      <TouchableOpacity 
        style={[styles.fab, showLocation && styles.fabActive]} 
        onPress={handleLocationPress}
      >
        <Image 
          source={require('../assets/icons/ic-menu-mylocation.png')} 
          style={[styles.fabIcon, showLocation && styles.fabIconActive]} 
        />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  fab: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 6,
  },
  fabActive: {
    backgroundColor: '#007AFF',
  },
  fabIcon: {
    width: 24,
    height: 24,
    resizeMode: 'contain',
    tintColor: '#555',
  },
  fabIconActive: {
    tintColor: '#fff',
  },
  markerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerHitbox: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calloutBubble: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 14,
    minWidth: 100,
    maxWidth: Math.min(280, Dimensions.get('window').width - 80),
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8,
  },
  calloutLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  calloutLoadingText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  calloutAddressText: {
    fontSize: 13,
    color: '#1e293b',
    fontWeight: '600',
    textAlign: 'center',
  },
  bubbleTip: {
    position: 'absolute',
    bottom: -6,
    alignSelf: 'center',
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#ffffff',
  },
  markerImage: {
    width: 32,
    height: 32,
    resizeMode: 'contain',
  },
  instructionBanner: {
    position: 'absolute',
    top: 20,
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  instructionText: {
    color: '#334155',
    fontSize: 14,
    fontWeight: '600',
  },
});

