## ADDED Requirements

### Requirement: Hosted operation
Vyasa SHALL run as an application of the Chakra host with the same screens and operations as the standalone application.

#### Scenario: Data stays out of the build
- **WHEN** Vyasa runs in Chakra and `VYASA_HOME` is not set
- **THEN** its index and settings are kept in the data folder Chakra gives the application

#### Scenario: A failed operation
- **WHEN** an operation fails in the hosted application
- **THEN** the screen receives the same message as in the standalone application
