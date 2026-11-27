export interface NavItemConfig {
  title: string;
  href: string;
  icon: string;
  disabled?: boolean;
}

export interface MetricCardData {
  title: string;
  value: string | number;
  change?: string;
  trend?: 'up' | 'down' | 'neutral';
  description?: string;
}
