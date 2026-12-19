// Esquema v0.2 embebido (ADR-0012): contrato de datos del Vehicle Pack v0.2.
// Derivado de schema-v01.ts; los cambios respecto a v0.1 son acotados:
// - etiquetas schema @0.2 (pack, vehicle, sources, states);
// - acción de dominio nueva 'lower_vehicle' (bajada/retirada de soportes);
// - Step.effects admite, además de un id de estado (asigna true), un objeto
//   { state, value } con value booleano (asigna el valor indicado).
// El documento JSON Schema equivalente debe publicarse en
// docs/schemas/vehicle-pack.v0.2.schema.json (mismo contenido, propiedad de Mavis).
// No editar a mano sin ADR: si cambia el contrato v0.2, regenerar junto con la migración.
import type { JsonSchemaNode } from "./json-schema.ts";

export const VEHICLE_PACK_SCHEMA_V02: JsonSchemaNode = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://garagetwin.example/schemas/vehicle-pack.v0.2.schema.json",
  "oneOf": [
    {
      "$ref": "#/$defs/packDocument"
    },
    {
      "$ref": "#/$defs/vehicleDocument"
    },
    {
      "$ref": "#/$defs/sourcesDocument"
    },
    {
      "$ref": "#/$defs/domainStatesDocument"
    }
  ],
  "$defs": {
    "packDocument": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "schema",
        "id",
        "version",
        "status",
        "language",
        "title",
        "description",
        "vehicle_ref",
        "sources_ref",
        "applies_to",
        "scope",
        "procedures",
        "diagnostics",
        "quality"
      ],
      "properties": {
        "schema": {
          "const": "garage-twin/vehicle-pack@0.2"
        },
        "id": {
          "$ref": "#/$defs/packId"
        },
        "version": {
          "$ref": "#/$defs/version"
        },
        "status": {
          "$ref": "#/$defs/packStatus"
        },
        "language": {
          "type": "string",
          "pattern": "^[a-z]{2}-[A-Z]{2}$"
        },
        "title": {
          "type": "string",
          "minLength": 1
        },
        "description": {
          "type": "string",
          "minLength": 1
        },
        "vehicle_ref": {
          "type": "string",
          "minLength": 1
        },
        "sources_ref": {
          "type": "string",
          "minLength": 1
        },
        "applies_to": {
          "$ref": "#/$defs/appliesTo"
        },
        "scope": {
          "$ref": "#/$defs/scope"
        },
        "procedures": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/manifestProcedure"
          }
        },
        "diagnostics": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/manifestDiagnostic"
          }
        },
        "quality": {
          "$ref": "#/$defs/quality"
        }
      }
    },
    "vehicleDocument": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "schema",
        "id",
        "pack_ref",
        "identity",
        "unit_profile",
        "candidate_specs"
      ],
      "properties": {
        "schema": {
          "const": "garage-twin/vehicle@0.2"
        },
        "id": {
          "$ref": "#/$defs/packId"
        },
        "pack_ref": {
          "type": "string",
          "minLength": 1
        },
        "identity": {
          "$ref": "#/$defs/identity"
        },
        "unit_profile": {
          "$ref": "#/$defs/unitProfile"
        },
        "candidate_specs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/candidateSpec"
          }
        },
        "maintenance_context": {
          "$ref": "#/$defs/maintenanceContext"
        },
        "pending": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1
          }
        }
      }
    },
    "sourcesDocument": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "schema",
        "accessed",
        "policy",
        "sources"
      ],
      "properties": {
        "schema": {
          "const": "garage-twin/sources@0.2"
        },
        "accessed": {
          "type": "string",
          "format": "date"
        },
        "policy": {
          "type": "string",
          "minLength": 1
        },
        "sources": {
          "type": "array",
          "minItems": 1,
          "items": {
            "$ref": "#/$defs/Source"
          }
        }
      }
    },
    "domainStatesDocument": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "schema",
        "pack_ref",
        "states"
      ],
      "properties": {
        "schema": {
          "const": "garage-twin/states@0.2"
        },
        "pack_ref": {
          "type": "string",
          "minLength": 1
        },
        "states": {
          "type": "array",
          "minItems": 1,
          "items": {
            "$ref": "#/$defs/domainState"
          }
        }
      }
    },
    "manifestProcedure": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "title",
        "status",
        "executable",
        "risk",
        "document"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/dottedId"
        },
        "title": {
          "type": "string",
          "minLength": 1
        },
        "status": {
          "$ref": "#/$defs/procedureStatus"
        },
        "executable": {
          "type": "boolean"
        },
        "risk": {
          "$ref": "#/$defs/riskLevel"
        },
        "document": {
          "oneOf": [
            {
              "type": "string",
              "minLength": 1
            },
            {
              "type": "null"
            }
          ]
        },
        "blocked_by": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1
          }
        },
        "note": {
          "type": "string",
          "minLength": 1
        }
      },
      "allOf": [
        {
          "if": {
            "properties": {
              "executable": {
                "const": true
              }
            },
            "required": [
              "executable"
            ]
          },
          "then": {
            "properties": {
              "status": {
                "const": "validated"
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "status": {
                "const": "validated"
              }
            },
            "required": [
              "status"
            ]
          },
          "then": {
            "properties": {
              "document": {
                "type": "string",
                "minLength": 1
              },
              "blocked_by": {
                "maxItems": 0
              }
            }
          }
        }
      ]
    },
    "manifestDiagnostic": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "title",
        "status",
        "executable",
        "synthetic",
        "risk",
        "document"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/dottedId"
        },
        "title": {
          "type": "string",
          "minLength": 1
        },
        "status": {
          "$ref": "#/$defs/diagnosticStatus"
        },
        "executable": {
          "type": "boolean"
        },
        "synthetic": {
          "type": "boolean"
        },
        "risk": {
          "$ref": "#/$defs/riskLevel"
        },
        "document": {
          "oneOf": [
            {
              "type": "string",
              "minLength": 1
            },
            {
              "type": "null"
            }
          ]
        },
        "blocked_by": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1
          }
        },
        "note": {
          "type": "string",
          "minLength": 1
        }
      },
      "allOf": [
        {
          "if": {
            "properties": {
              "executable": {
                "const": true
              }
            },
            "required": [
              "executable"
            ]
          },
          "then": {
            "properties": {
              "status": {
                "const": "validated"
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "status": {
                "const": "validated"
              }
            },
            "required": [
              "status"
            ]
          },
          "then": {
            "properties": {
              "document": {
                "type": "string",
                "minLength": 1
              },
              "blocked_by": {
                "maxItems": 0
              }
            }
          }
        }
      ]
    },
    "appliesTo": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "make",
        "model",
        "chassis_code",
        "generation",
        "market",
        "years",
        "engines",
        "transmissions"
      ],
      "properties": {
        "make": {
          "type": "string",
          "minLength": 1
        },
        "model": {
          "type": "string",
          "minLength": 1
        },
        "chassis_code": {
          "type": "string",
          "minLength": 1
        },
        "generation": {
          "type": "string",
          "minLength": 1
        },
        "market": {
          "type": "string",
          "minLength": 1
        },
        "years": {
          "type": "string",
          "minLength": 1
        },
        "engines": {
          "type": "array",
          "minItems": 1,
          "items": {
            "type": "string",
            "minLength": 1
          }
        },
        "transmissions": {
          "type": "array",
          "minItems": 1,
          "items": {
            "type": "string",
            "minLength": 1
          }
        }
      }
    },
    "riskPolicy": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "fail_closed",
        "simulation_requires_verified_specs",
        "require_unit_profile_for_critical_conditions",
        "require_visual_2d_binding",
        "visual_3d_optional",
        "personal_data_in_pack",
        "full_manuals_in_pack"
      ],
      "properties": {
        "fail_closed": {
          "const": true
        },
        "simulation_requires_verified_specs": {
          "const": true
        },
        "require_unit_profile_for_critical_conditions": {
          "const": true
        },
        "require_visual_2d_binding": {
          "const": true
        },
        "visual_3d_optional": {
          "type": "boolean"
        },
        "personal_data_in_pack": {
          "const": false
        },
        "full_manuals_in_pack": {
          "const": false
        }
      }
    },
    "scope": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "stem",
        "risk_policy"
      ],
      "properties": {
        "stem": {
          "type": "string",
          "minLength": 1
        },
        "risk_policy": {
          "$ref": "#/$defs/riskPolicy"
        }
      }
    },
    "quality": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "source_policy",
        "review_required_by",
        "last_reviewed",
        "last_review_report",
        "open_blockers"
      ],
      "properties": {
        "source_policy": {
          "type": "string",
          "minLength": 1
        },
        "review_required_by": {
          "type": "string",
          "pattern": "^[a-z][a-z0-9-]*$"
        },
        "last_reviewed": {
          "oneOf": [
            {
              "type": "string",
              "format": "date"
            },
            {
              "type": "null"
            }
          ]
        },
        "last_review_report": {
          "oneOf": [
            {
              "type": "string",
              "pattern": "^docs/reviews/[A-Za-z0-9][A-Za-z0-9._-]*\\.md$"
            },
            {
              "type": "null"
            }
          ]
        },
        "open_blockers": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1
          }
        }
      }
    },
    "identity": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "make",
        "model",
        "chassis_code",
        "generation",
        "market_scope",
        "engine",
        "drivetrain",
        "transmissions",
        "source_refs"
      ],
      "properties": {
        "make": {
          "type": "string",
          "minLength": 1
        },
        "model": {
          "type": "string",
          "minLength": 1
        },
        "chassis_code": {
          "type": "string",
          "minLength": 1
        },
        "generation": {
          "type": "string",
          "minLength": 1
        },
        "market_scope": {
          "type": "string",
          "minLength": 1
        },
        "body": {
          "type": "string",
          "minLength": 1
        },
        "engine": {
          "$ref": "#/$defs/engineIdentity"
        },
        "drivetrain": {
          "type": "string",
          "minLength": 1
        },
        "transmissions": {
          "type": "array",
          "minItems": 1,
          "items": {
            "$ref": "#/$defs/transmission"
          }
        },
        "brakes_note": {
          "type": "string",
          "minLength": 1
        },
        "model_years_note": {
          "type": "string",
          "minLength": 1
        },
        "source_refs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/sourceId"
          },
          "uniqueItems": true
        }
      }
    },
    "engineIdentity": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "code",
        "type",
        "displacement_cc",
        "source_refs"
      ],
      "properties": {
        "code": {
          "type": "string",
          "minLength": 1
        },
        "\u0074oyota_engine_code": {
          "type": "string",
          "minLength": 1
        },
        "type": {
          "type": "string",
          "minLength": 1
        },
        "displacement_cc": {
          "type": "number",
          "exclusiveMinimum": 0
        },
        "bore_mm": {
          "type": "number",
          "exclusiveMinimum": 0
        },
        "stroke_mm": {
          "type": "number",
          "exclusiveMinimum": 0
        },
        "compression_ratio": {
          "type": "number",
          "exclusiveMinimum": 0
        },
        "max_power_kw": {
          "type": "number",
          "exclusiveMinimum": 0
        },
        "max_power_din_hp": {
          "type": "number",
          "exclusiveMinimum": 0
        },
        "max_power_rpm": {
          "type": "number",
          "exclusiveMinimum": 0
        },
        "max_torque_nm": {
          "type": "number",
          "exclusiveMinimum": 0
        },
        "max_torque_rpm": {
          "type": "string",
          "minLength": 1
        },
        "source_refs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/sourceId"
          },
          "uniqueItems": true
        }
      }
    },
    "transmission": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "name",
        "source_refs"
      ],
      "properties": {
        "id": {
          "type": "string",
          "pattern": "^[A-Za-z0-9]+$"
        },
        "name": {
          "type": "string",
          "minLength": 1
        },
        "source_refs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/sourceId"
          },
          "uniqueItems": true
        }
      }
    },
    "unitProfile": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "status",
        "year",
        "first_registration",
        "market",
        "trim",
        "transmission",
        "engine_code",
        "mileage_km",
        "modifications",
        "tire_size",
        "wheel_size",
        "owner_manual_edition",
        "maintenance_history_available",
        "obd_adapter",
        "private_vin_ref",
        "notes"
      ],
      "properties": {
        "status": {
          "enum": [
            "incomplete",
            "complete"
          ]
        },
        "year": {
          "type": [
            "integer",
            "null"
          ],
          "minimum": 1900,
          "maximum": 2100
        },
        "first_registration": {
          "type": [
            "string",
            "null"
          ],
          "minLength": 1
        },
        "market": {
          "type": [
            "string",
            "null"
          ],
          "minLength": 1
        },
        "trim": {
          "type": [
            "string",
            "null"
          ],
          "minLength": 1
        },
        "transmission": {
          "type": [
            "string",
            "null"
          ],
          "minLength": 1
        },
        "engine_code": {
          "type": [
            "string",
            "null"
          ],
          "minLength": 1
        },
        "mileage_km": {
          "type": [
            "integer",
            "null"
          ],
          "minimum": 0
        },
        "modifications": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1
          }
        },
        "tire_size": {
          "type": [
            "string",
            "null"
          ],
          "minLength": 1
        },
        "wheel_size": {
          "type": [
            "string",
            "null"
          ],
          "minLength": 1
        },
        "owner_manual_edition": {
          "type": [
            "string",
            "null"
          ],
          "minLength": 1
        },
        "maintenance_history_available": {
          "type": [
            "boolean",
            "null"
          ]
        },
        "obd_adapter": {
          "type": [
            "string",
            "null"
          ],
          "minLength": 1
        },
        "private_vin_ref": {
          "oneOf": [
            {
              "type": "null"
            },
            {
              "type": "string",
              "pattern": "^local:[a-z0-9_-]{1,16}$"
            }
          ]
        },
        "notes": {
          "type": "string",
          "minLength": 1
        }
      }
    },
    "maintenanceContext": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "europe_schedule_ref",
        "europe_schedule_note",
        "us_schedule_note",
        "status"
      ],
      "properties": {
        "europe_schedule_ref": {
          "oneOf": [
            {
              "$ref": "#/$defs/sourceId"
            },
            {
              "type": "null"
            }
          ]
        },
        "europe_schedule_note": {
          "type": "string",
          "minLength": 1
        },
        "us_schedule_note": {
          "type": "string",
          "minLength": 1
        },
        "status": {
          "enum": [
            "pending",
            "partially_verified",
            "verified",
            "deprecated"
          ]
        }
      }
    },
    "conditions": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "year",
        "market",
        "transmission",
        "engine"
      ],
      "properties": {
        "year": {
          "type": "string",
          "minLength": 1
        },
        "market": {
          "type": "string",
          "minLength": 1
        },
        "transmission": {
          "type": "string",
          "minLength": 1
        },
        "engine": {
          "type": "string",
          "minLength": 1
        },
        "applies_to_unit": {
          "type": "boolean"
        },
        "tire": {
          "type": "string",
          "minLength": 1
        },
        "reservation": {
          "type": "string",
          "minLength": 1
        },
        "note": {
          "type": "string",
          "minLength": 1
        }
      }
    },
    "tolerance": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "kind",
            "value"
          ],
          "properties": {
            "kind": {
              "const": "symmetric"
            },
            "value": {
              "type": "number",
              "minimum": 0
            },
            "unit": {
              "$ref": "#/$defs/unit"
            }
          }
        },
        {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "kind",
            "min",
            "max"
          ],
          "properties": {
            "kind": {
              "const": "range"
            },
            "min": {
              "type": "number"
            },
            "max": {
              "type": "number"
            },
            "unit": {
              "$ref": "#/$defs/unit"
            }
          }
        }
      ]
    },
    "specValue": {
      "oneOf": [
        {
          "type": "number"
        },
        {
          "type": "string",
          "minLength": 1
        }
      ]
    },
    "specRef": {
      "type": "string",
      "pattern": "^@spec\\([a-z][a-z0-9_-]*(\\.[a-z0-9][a-z0-9_-]*)+\\)$"
    },
    "supportPointsRef": {
      "type": "string",
      "pattern": "^@spec\\(lift\\.support_points\\.[a-z0-9][a-z0-9_-]*(?:\\.[a-z0-9][a-z0-9_-]*)*\\)$"
    },
    "Spec": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "label",
        "value",
        "unit",
        "conditions",
        "source_refs",
        "status"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/dottedId"
        },
        "label": {
          "type": "string",
          "minLength": 1
        },
        "value": {
          "$ref": "#/$defs/specValue"
        },
        "unit": {
          "$ref": "#/$defs/unit"
        },
        "tolerance": {
          "$ref": "#/$defs/tolerance"
        },
        "conditions": {
          "$ref": "#/$defs/conditions"
        },
        "source_refs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/sourceId"
          },
          "uniqueItems": true
        },
        "status": {
          "$ref": "#/$defs/verificationStatus"
        },
        "origin": {
          "type": "string",
          "minLength": 1
        },
        "reason_not_usable": {
          "type": "string",
          "minLength": 1
        },
        "approximation": {
          "$ref": "#/$defs/approximation"
        }
      }
    },
    "candidateSpec": {
      "allOf": [
        {
          "$ref": "#/$defs/Spec"
        },
        {
          "required": [
            "origin"
          ]
        }
      ]
    },
    "approximation": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "scope",
        "basis",
        "caution",
        "declared_on"
      ],
      "properties": {
        "scope": {
          "const": "identification"
        },
        "basis": {
          "type": "string",
          "minLength": 1
        },
        "caution": {
          "type": "string",
          "minLength": 1
        },
        "declared_on": {
          "type": "string",
          "format": "date",
          "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
        },
        "declared_by": {
          "type": "string",
          "minLength": 1
        }
      }
    },
    "Source": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "type",
        "title",
        "publisher",
        "edition",
        "market",
        "language",
        "review_level",
        "full_text_reviewed",
        "status",
        "applies_to_unit",
        "notes"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/sourceId"
        },
        "type": {
          "$ref": "#/$defs/sourceType"
        },
        "title": {
          "type": "string",
          "minLength": 1
        },
        "publisher": {
          "type": "string",
          "minLength": 1
        },
        "edition": {
          "type": "string",
          "minLength": 1
        },
        "market": {
          "type": "string",
          "minLength": 1
        },
        "language": {
          "type": "string",
          "pattern": "^(multi|[a-z]{2}(-[A-Z]{2})?)$"
        },
        "url": {
          "type": "string",
          "minLength": 1
        },
        "locator": {
          "type": "string",
          "minLength": 1
        },
        "accessed": {
          "type": "string",
          "format": "date"
        },
        "review_level": {
          "$ref": "#/$defs/reviewLevel"
        },
        "full_text_reviewed": {
          "type": "boolean"
        },
        "status": {
          "$ref": "#/$defs/sourceStatus"
        },
        "applies_to_unit": {
          "enum": [
            true,
            false,
            "partial",
            "pending",
            null
          ]
        },
        "notes": {
          "type": "string",
          "minLength": 1
        }
      },
      "anyOf": [
        {
          "required": [
            "url"
          ]
        },
        {
          "required": [
            "locator"
          ]
        }
      ]
    },
    "VisualBinding": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "schematic_2d"
      ],
      "properties": {
        "schematic_2d": {
          "$ref": "#/$defs/visualBinding2d"
        },
        "model_3d": {
          "$ref": "#/$defs/visualBinding3d"
        }
      }
    },
    "visualBinding2d": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "asset",
        "node_id"
      ],
      "properties": {
        "asset": {
          "type": "string",
          "pattern": "^assets/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9][A-Za-z0-9._-]*\\.svg$"
        },
        "node_id": {
          "type": "string",
          "pattern": "^[A-Za-z][A-Za-z0-9_-]*$"
        }
      }
    },
    "visualBinding3d": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "asset",
        "node_id"
      ],
      "properties": {
        "asset": {
          "type": "string",
          "pattern": "^assets/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9][A-Za-z0-9._-]*\\.glb$"
        },
        "node_id": {
          "type": "string",
          "pattern": "^[A-Za-z][A-Za-z0-9_.-]*$"
        },
        "clip": {
          "type": "string",
          "minLength": 1
        },
        "illustrative": {
          "type": "boolean"
        }
      }
    },
    "check": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "type",
            "rule"
          ],
          "properties": {
            "type": {
              "const": "safety_gate"
            },
            "rule": {
              "type": "string",
              "pattern": "^[a-z][a-z0-9_-]*(\\.[a-z0-9][a-z0-9_-]*)+\\s*==\\s*(true|false|-?[0-9]+(\\.[0-9]+)?|\"[^\"\\n]+\")$"
            }
          }
        },
        {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "type",
            "tool"
          ],
          "properties": {
            "type": {
              "const": "tool_required"
            },
            "tool": {
              "$ref": "#/$defs/dottedId"
            }
          }
        },
        {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "type",
            "state",
            "equals"
          ],
          "properties": {
            "type": {
              "const": "state"
            },
            "state": {
              "$ref": "#/$defs/dottedId"
            },
            "equals": {
              "type": [
                "boolean",
                "number",
                "string"
              ]
            }
          }
        },
        {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "type",
            "spec"
          ],
          "properties": {
            "type": {
              "const": "measurement"
            },
            "spec": {
              "$ref": "#/$defs/specRef"
            }
          }
        }
      ]
    },
    "parameterValue": {
      "oneOf": [
        {
          "type": "number"
        },
        {
          "type": "boolean"
        },
        {
          "$ref": "#/$defs/specRef"
        }
      ]
    },
    "parameters": {
      "type": "object",
      "propertyNames": {
        "pattern": "^[a-z][a-z0-9_]*$"
      },
      "properties": {
        "support_points": {
          "$ref": "#/$defs/supportPointsRef"
        }
      },
      "additionalProperties": {
        "$ref": "#/$defs/parameterValue"
      }
    },
    "effect": {
      "oneOf": [
        {
          "$ref": "#/$defs/dottedId"
        },
        {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "state",
            "value"
          ],
          "properties": {
            "state": {
              "$ref": "#/$defs/dottedId"
            },
            "value": {
              "type": "boolean"
            }
          }
        }
      ]
    },
    "Step": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "title",
        "instruction",
        "action_type",
        "target",
        "preconditions",
        "effects",
        "checks",
        "hints",
        "visual_bindings"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/dottedId"
        },
        "title": {
          "type": "string",
          "minLength": 1
        },
        "instruction": {
          "type": "string",
          "minLength": 1
        },
        "action_type": {
          "$ref": "#/$defs/actionType"
        },
        "target": {
          "$ref": "#/$defs/dottedId"
        },
        "tool": {
          "oneOf": [
            {
              "$ref": "#/$defs/dottedId"
            },
            {
              "type": "null"
            }
          ]
        },
        "parameters": {
          "$ref": "#/$defs/parameters"
        },
        "preconditions": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/dottedId"
          },
          "uniqueItems": true
        },
        "effects": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/effect"
          }
        },
        "checks": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/check"
          }
        },
        "hints": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1
          }
        },
        "safety_gate": {
          "type": "boolean"
        },
        "optional": {
          "type": "boolean"
        },
        "visual_bindings": {
          "$ref": "#/$defs/VisualBinding"
        }
      }
    },
    "Procedure": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "title",
        "system",
        "risk",
        "status",
        "steps",
        "prerequisites",
        "tools",
        "parts",
        "consumables",
        "final_checks"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/dottedId"
        },
        "title": {
          "type": "string",
          "minLength": 1
        },
        "system": {
          "$ref": "#/$defs/systemKey"
        },
        "risk": {
          "$ref": "#/$defs/riskLevel"
        },
        "status": {
          "$ref": "#/$defs/procedureStatus"
        },
        "steps": {
          "type": "array",
          "minItems": 1,
          "items": {
            "$ref": "#/$defs/Step"
          }
        },
        "prerequisites": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/dottedId"
          },
          "uniqueItems": true
        },
        "tools": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/dottedId"
          },
          "uniqueItems": true
        },
        "parts": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/dottedId"
          },
          "uniqueItems": true
        },
        "consumables": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/dottedId"
          },
          "uniqueItems": true
        },
        "final_checks": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/check"
          }
        }
      }
    },
    "Part": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "name",
        "system",
        "replaceable",
        "spec_refs"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/dottedId"
        },
        "name": {
          "type": "string",
          "minLength": 1
        },
        "system": {
          "$ref": "#/$defs/systemKey"
        },
        "parent": {
          "oneOf": [
            {
              "$ref": "#/$defs/dottedId"
            },
            {
              "type": "null"
            }
          ]
        },
        "replaceable": {
          "type": "boolean"
        },
        "spec_refs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/dottedId"
          },
          "uniqueItems": true
        },
        "visual_bindings": {
          "$ref": "#/$defs/VisualBinding"
        }
      }
    },
    "Tool": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "name",
        "type",
        "safety_equipment"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/dottedId"
        },
        "name": {
          "type": "string",
          "minLength": 1
        },
        "type": {
          "$ref": "#/$defs/systemKey"
        },
        "size": {
          "type": [
            "string",
            "null"
          ],
          "minLength": 1
        },
        "calibrated": {
          "type": "boolean"
        },
        "safety_equipment": {
          "type": "boolean"
        }
      }
    },
    "Consumable": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "name",
        "spec_refs"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/dottedId"
        },
        "name": {
          "type": "string",
          "minLength": 1
        },
        "system": {
          "$ref": "#/$defs/systemKey"
        },
        "spec_refs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/dottedId"
          },
          "uniqueItems": true
        },
        "visual_bindings": {
          "$ref": "#/$defs/VisualBinding"
        }
      }
    },
    "diagnosticItem": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "title"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/dottedId"
        },
        "title": {
          "type": "string",
          "minLength": 1
        },
        "detail": {
          "type": "string",
          "minLength": 1
        },
        "expected": {
          "type": "string",
          "minLength": 1
        },
        "data_refs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/dottedId"
          },
          "uniqueItems": true
        }
      }
    },
    "DiagnosticCase": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "title",
        "status",
        "synthetic",
        "risk",
        "symptoms",
        "dtcs",
        "hidden_fault",
        "tests",
        "data_model",
        "repair_actions",
        "verification"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/dottedId"
        },
        "title": {
          "type": "string",
          "minLength": 1
        },
        "status": {
          "$ref": "#/$defs/diagnosticStatus"
        },
        "synthetic": {
          "type": "boolean"
        },
        "risk": {
          "$ref": "#/$defs/riskLevel"
        },
        "symptoms": {
          "type": "array",
          "minItems": 1,
          "items": {
            "type": "string",
            "minLength": 1
          }
        },
        "dtcs": {
          "type": "array",
          "items": {
            "type": "string",
            "pattern": "^[PCBU][0-9A-F]{4}$"
          },
          "uniqueItems": true
        },
        "hidden_fault": {
          "type": "string",
          "minLength": 1
        },
        "tests": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/diagnosticItem"
          }
        },
        "data_model": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/diagnosticItem"
          }
        },
        "repair_actions": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/diagnosticItem"
          }
        },
        "verification": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/diagnosticItem"
          }
        }
      }
    },
    "domainState": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "type",
        "initial",
        "description"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/dottedId"
        },
        "type": {
          "const": "boolean"
        },
        "initial": {
          "type": "boolean"
        },
        "protected": {
          "type": "boolean"
        },
        "description": {
          "type": "string",
          "minLength": 1
        },
        "source_refs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/sourceId"
          },
          "uniqueItems": true
        }
      },
      "if": {
        "properties": {
          "id": {
            "const": "vehicle.supported_on_jack_stands"
          }
        },
        "required": [
          "id"
        ]
      },
      "then": {
        "properties": {
          "type": {
            "const": "boolean"
          },
          "initial": {
            "const": false
          },
          "protected": {
            "const": true
          }
        },
        "required": [
          "type",
          "initial",
          "protected"
        ]
      }
    },
    "packId": {
      "type": "string",
      "pattern": "^[a-z][a-z0-9-]*$",
      "maxLength": 64
    },
    "dottedId": {
      "type": "string",
      "pattern": "^[a-z][a-z0-9_-]*(\\.[a-z0-9][a-z0-9_-]*)+$",
      "maxLength": 128
    },
    "sourceId": {
      "type": "string",
      "pattern": "^S-[0-9]{3}$"
    },
    "version": {
      "type": "string",
      "pattern": "^[0-9]+\\.[0-9]+\\.[0-9]+(-[a-z0-9]+(\\.[a-z0-9]+)*)?$"
    },
    "systemKey": {
      "type": "string",
      "pattern": "^[a-z][a-z0-9_]*$"
    },
    "verificationStatus": {
      "enum": [
        "verified",
        "unverified",
        "quarantine",
        "deprecated"
      ]
    },
    "packStatus": {
      "enum": [
        "draft",
        "review",
        "validated",
        "deprecated"
      ]
    },
    "procedureStatus": {
      "enum": [
        "planned",
        "draft",
        "review",
        "validated",
        "deprecated"
      ]
    },
    "diagnosticStatus": {
      "enum": [
        "planned",
        "draft",
        "review",
        "validated",
        "deprecated"
      ]
    },
    "riskLevel": {
      "enum": [
        "low",
        "medium",
        "high"
      ]
    },
    "actionType": {
      "enum": [
        "place_tool",
        "remove",
        "install",
        "loosen",
        "torque",
        "measure",
        "inspect",
        "fill",
        "drain",
        "clean",
        "lubricate",
        "verify",
        "start_engine",
        "stop_engine",
        "lower_vehicle"
      ]
    },
    "sourceType": {
      "enum": [
        "owner_manual",
        "press_kit",
        "press_release",
        "maintenance_schedule",
        "maintenance_guide",
        "recall_notice",
        "oem_portal",
        "parts_catalog",
        "service_manual",
        "vehicle_build_sheet"
      ]
    },
    "reviewLevel": {
      "enum": [
        "metadata_and_snippets",
        "full_text",
        "none"
      ]
    },
    "sourceStatus": {
      "enum": [
        "located",
        "pending",
        "quarantined",
        "deprecated"
      ]
    },
    "unit": {
      "enum": [
        "L",
        "mL",
        "N*m",
        "kPa",
        "bar",
        "psi",
        "min",
        "s",
        "h",
        "°C",
        "mm",
        "cm",
        "m",
        "km",
        "km/h",
        "rpm",
        "kg",
        "g",
        "N",
        "W",
        "kW",
        "V",
        "A",
        "ohm",
        "°",
        "%",
        "adimensional",
        "SAE",
        "API/ILSAC",
        "P/N",
        "condición de seguridad"
      ]
    }
  }
};
