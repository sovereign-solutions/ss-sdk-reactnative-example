
//
//  SsTrackingSdkModule.swift
//  SampleMap
//

import Foundation
import React
import Sovereigniostracking

@objc(SsTrackingSdkModule)
final class SsTrackingSdkModule: NSObject {

    private let sdk = SSBackgroundGeolocation.shared

    private let backgroundLocationConsentKey =
        "background_location_consent_v1"

    private let trackingUsernameKey =
        "ss_tracking_username"

    private let trackingEnabledKey =
        "ss_tracking_enabled"

    // MARK: - Signed In Username

    @objc(getSignedInUsername:rejecter:)
    func getSignedInUsername(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        let defaults = UserDefaults.standard

        let saved = defaults.string(
            forKey: "signed_in_username"
        )

        let legacy = defaults.bool(
            forKey: trackingEnabledKey
        )
        ? defaults.string(forKey: trackingUsernameKey) ?? ""
        : ""

        resolve(saved ?? legacy)
    }

    // MARK: - Save Username

    @objc(saveSignedInUsername:resolver:rejecter:)
    func saveSignedInUsername(
        _ username: String,
        resolver resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        UserDefaults.standard.set(
            username.trimmingCharacters(
                in: .whitespacesAndNewlines
            ),
            forKey: "signed_in_username"
        )

        resolve(true)
    }

    // MARK: - Saved Tracking Status

    @objc(getSavedTrackingStatus:rejecter:)
    func getSavedTrackingStatus(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        resolve([
            "enabled": UserDefaults.standard.bool(
                forKey: trackingEnabledKey
            ),
            "username": UserDefaults.standard.string(
                forKey: trackingUsernameKey
            ) ?? ""
        ] as [String: Any])
    }

    // MARK: - Background Location Consent

    @objc(getBackgroundLocationConsent:rejecter:)
    func getBackgroundLocationConsent(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        resolve(
            UserDefaults.standard.bool(
                forKey: backgroundLocationConsentKey
            )
        )
    }

    @objc(saveBackgroundLocationConsent:rejecter:)
    func saveBackgroundLocationConsent(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        UserDefaults.standard.set(
            true,
            forKey: backgroundLocationConsentKey
        )

        resolve(true)
    }

    // MARK: - Initialize And Start Tracking

    @objc(initAndStartTracking:registrationBaseUrl:trackingServerURL:apiKey:username:clientId:tenantName:skipLogin:accessToken:authorizationStrategy:resolver:rejecter:)
    func initAndStartTracking(
        _ authBaseUrl: String,
        registrationBaseUrl: String,
        trackingServerURL: String,
        apiKey: String,
        username: String,
        clientId: String,
        tenantName: String,
        skipLogin: Bool,
        accessToken: String?,
        authorizationStrategy: String,
        resolver resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        DispatchQueue.main.async {

            self.sdk.initSDK(
                authBaseUrl: authBaseUrl,
                registrationBaseUrl: registrationBaseUrl,
                trackingServerURL: trackingServerURL,
                apiKey: apiKey,
                username: username,
                clientId: clientId,
                accessToken: accessToken,
                skipLogin: skipLogin,
                tenantName: tenantName,
                authorizationStrategy: authorizationStrategy
            ) { success, token, error in

                guard success else {
                    reject(
                        "INIT_SDK_ERROR",
                        error ?? "SDK initialization failed",
                        nil
                    )
                    return
                }

                self.sdk.startTracking(
                    onSuccess: {

                        UserDefaults.standard.set(
                            username.trimmingCharacters(
                                in: .whitespacesAndNewlines
                            ),
                            forKey: self.trackingUsernameKey
                        )

                        UserDefaults.standard.set(
                            true,
                            forKey: self.trackingEnabledKey
                        )

                        resolve([
                            "success": true,
                            "message": "Tracking started successfully",
                            "username": username,
                            "accessToken": token ?? ""
                        ] as [String: Any])
                    },
                    onError: { message in
                        reject(
                            "START_TRACKING_ERROR",
                            message,
                            nil
                        )
                    }
                )
            }
        }
    }

    // MARK: - Start Tracking

    @objc(startTracking:rejecter:)
    func startTracking(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        DispatchQueue.main.async {

            self.sdk.startTracking(
                onSuccess: {

                    UserDefaults.standard.set(
                        true,
                        forKey: self.trackingEnabledKey
                    )

                    resolve("Tracking started")
                },
                onError: { message in
                    reject(
                        "START_TRACKING_ERROR",
                        message,
                        nil
                    )
                }
            )
        }
    }

    // MARK: - Stop Tracking

    @objc(stopTracking:rejecter:)
    func stopTracking(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        DispatchQueue.main.async {

            self.sdk.stopTracking(
                onSuccess: {

                    UserDefaults.standard.set(
                        false,
                        forKey: self.trackingEnabledKey
                    )

                    resolve("Tracking stopped")
                },
                onError: { message in
                    reject(
                        "STOP_TRACKING_ERROR",
                        message,
                        nil
                    )
                }
            )
        }
    }

    // MARK: - Tracking State

    @objc(getTrackingState:rejecter:)
    func getTrackingState(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        sdk.getState(
            onResult: { enabled, trackingMode in
                resolve([
                    "enabled": enabled,
                    "trackingMode": trackingMode ?? ""
                ] as [String: Any])
            },
            onError: { message in
                reject(
                    "GET_STATE_ERROR",
                    message,
                    nil
                )
            }
        )
    }

    // MARK: - Sync Tracking

    @objc(syncTracking:rejecter:)
    func syncTracking(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        sdk.sync(
            onSuccess: {
                resolve("Sync completed")
            },
            onError: { message in
                reject(
                    "SYNC_ERROR",
                    message,
                    nil
                )
            }
        )
    }

    // MARK: - Refresh Access Token

    @objc(refreshAccessToken:rejecter:)
    func refreshAccessToken(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        sdk.refreshAccessToken { success, token, error in

            if success {
                resolve([
                    "success": true,
                    "accessToken": token ?? ""
                ] as [String: Any])
            } else {
                reject(
                    "TOKEN_REFRESH_ERROR",
                    error ?? "Token refresh failed",
                    nil
                )
            }
        }
    }

    // MARK: - Destroy Tracking SDK

    @objc(destroyTrackingSdk:rejecter:)
    func destroyTrackingSdk(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        DispatchQueue.main.async {

            self.sdk.destroy(
                onSuccess: {

                    UserDefaults.standard.set(
                        false,
                        forKey: self.trackingEnabledKey
                    )

                    resolve("Tracking SDK destroyed")
                },
                onError: { message in
                    reject(
                        "DESTROY_SDK_ERROR",
                        message,
                        nil
                    )
                }
            )
        }
    }

    // MARK: - NEW: App Health Parameters

    @objc(getAppHealth:rejecter:)
    func getAppHealth(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        if #available(iOS 14.0, *) {

            AppHealthManager.shared.getAppHealth { health in

                DispatchQueue.main.async {
                    resolve(health)
                }
            }

        } else {
            reject(
                "APP_HEALTH_UNSUPPORTED",
                "App Health requires iOS 14 or later",
                nil
            )
        }
    }

    // MARK: - React Native Setup

    @objc
    static func requiresMainQueueSetup() -> Bool {
        return false
    }
}
