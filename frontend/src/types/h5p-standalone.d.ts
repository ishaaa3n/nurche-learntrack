declare module "h5p-standalone" {
  export interface H5PXAPIEvent {
    data?: {
      statement?: {
        id?: string;
        verb?: { id?: string };
        result?: { completion?: boolean; success?: boolean; score?: { raw?: number; max?: number } };
      };
    };
  }
  export class H5P {
    constructor(element: HTMLElement, options: { id: string; h5pJsonPath: string; frameJs: string; frameCss: string; fullScreen?: boolean });
    static externalDispatcher: {
      on(event: "xAPI", handler: (event: H5PXAPIEvent) => void): void;
      off(event: "xAPI", handler: (event: H5PXAPIEvent) => void): void;
    };
  }
}
