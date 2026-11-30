export interface LoadableComponent {
  expectLoaded(message?: string): Promise<void>;
}
