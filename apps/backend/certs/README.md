# Apple App Store trust anchors

Public DER root certificates downloaded from Apple's official PKI on 2026-10-17. These are public trust anchors, not signing credentials.

- https://www.apple.com/certificateauthority/AppleRootCA-G3.cer — SHA-256 `63343ABFB89A6A03EBB57E9B3F5FA7BE7C4F5C756F3017B3A8C488C3653E9179`
- https://www.apple.com/certificateauthority/AppleRootCA-G2.cer — SHA-256 `C2B9B042DD57830E7D117DAC55AC8AE19407D38E41D88F3215BC3A890444A050`

Include this directory in backend releases. The Apple server library checks signed StoreKit transactions and notification certificate chains against these roots, with online revocation checks enabled.
