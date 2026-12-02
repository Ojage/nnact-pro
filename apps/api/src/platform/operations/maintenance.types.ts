export interface MaintenanceState {
  active: boolean;
}

export interface MaintenanceReader {
  read(): MaintenanceState;
}
