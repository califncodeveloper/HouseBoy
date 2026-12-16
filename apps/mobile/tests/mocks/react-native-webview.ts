import React from 'react';

export const WebView = (props: any) => React.createElement('WebView', props);
export type WebViewMessageEvent = { nativeEvent: { data: string } };
