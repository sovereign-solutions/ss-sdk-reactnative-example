//
//  SsTrackingSdkModule.m
//  SampleMap
//
//  Created by surya on 25/09/26.
//


#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(SsTrackingSdkModule, NSObject)

RCT_EXTERN_METHOD(getSignedInUsername:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(saveSignedInUsername:(NSString *)username
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(getSavedTrackingStatus:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(getBackgroundLocationConsent:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(saveBackgroundLocationConsent:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(
  initAndStartTracking:
    (NSString *)authBaseUrl
  registrationBaseUrl:
    (NSString *)registrationBaseUrl
  trackingServerURL:
    (NSString *)trackingServerURL
  apiKey:
    (NSString *)apiKey
  username:
    (NSString *)username
  clientId:
    (NSString *)clientId
  tenantName:
    (NSString *)tenantName
  skipLogin:
    (BOOL)skipLogin
  accessToken:
    (NSString *)accessToken
  authorizationStrategy:
    (NSString *)authorizationStrategy
  resolver:
    (RCTPromiseResolveBlock)resolve
  rejecter:
    (RCTPromiseRejectBlock)reject
)

RCT_EXTERN_METHOD(
  startTracking:
    (RCTPromiseResolveBlock)resolve
  rejecter:
    (RCTPromiseRejectBlock)reject
)

RCT_EXTERN_METHOD(
  stopTracking:
    (RCTPromiseResolveBlock)resolve
  rejecter:
    (RCTPromiseRejectBlock)reject
)

RCT_EXTERN_METHOD(
  getTrackingState:
    (RCTPromiseResolveBlock)resolve
  rejecter:
    (RCTPromiseRejectBlock)reject
)

RCT_EXTERN_METHOD(
  syncTracking:
    (RCTPromiseResolveBlock)resolve
  rejecter:
    (RCTPromiseRejectBlock)reject
)

RCT_EXTERN_METHOD(
  refreshAccessToken:
    (RCTPromiseResolveBlock)resolve
  rejecter:
    (RCTPromiseRejectBlock)reject
)

RCT_EXTERN_METHOD(
  destroyTrackingSdk:
    (RCTPromiseResolveBlock)resolve
  rejecter:
    (RCTPromiseRejectBlock)reject
)

RCT_EXTERN_METHOD(
    getAppHealth:(RCTPromiseResolveBlock)resolve
    rejecter:(RCTPromiseRejectBlock)reject
)

@end
