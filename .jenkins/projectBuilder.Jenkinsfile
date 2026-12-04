projectBuilderV5 (
    buildAgent:[
        taskDefinitionOverride: "upgrade-ci:3"
    ],
    initScripts: [
        [
            script: 'npx yarn',
            log: 'yarn-install.log'
        ]
    ],
    projects: [
        "upgrade-service":[
            artifactType: "ecr",
            versioning: "branch",
            s3Context: [
                glob: "packages/backend/**/*,packages/types/**/*,packages/frontend/package.json,*.json,yarn.lock,.yarn*",
                exclude: "**/node_modules,**/node_modules/**,**/*.log,.git"
            ],
            dockerConfig: [
                cpu: 2048,
                memory: 8192,
                dockerFile: "packages/backend/cl.Dockerfile",
                requiresCodeArtifactToken: true,
            ],
            automatedBranchBuilds: [
                "dev",
                "release/.*"
            ],
            fileFilter: [
                exclude: [
                    "gitbook/.*"
                ]
            ]
        ],
        "upgrade":[
            artifactType: 'codeartifact',
            artifactDir: 'packages/frontend/dist/upgrade/browser',
            artifactPrefix: "upgrade",
            versioning: 'branch',
            oneArtifactPerEnvironment: true,
            buildScripts: [
                [
                    script: 'npx yarn workspace upgrade-frontend test',
                    githubCheck: "upgrade-frontend-test",
                    log: "upgrade-frontend-test.log"
                ],
                [
                    script: 'npx yarn workspace upgrade-frontend prebuild:project',
                    log: 'env-pre-build.log',
                ],
                [
                    script: 'npx yarn workspace upgrade-frontend build:project',
                    log: '${projectName}-build.log',
                    githubCheck: '${projectName}-build'
                ]
            ],
            envVars: [
                // The parameters for every environment are in the CLI Shared Services account
                API_BASE_URL: '@ssm(/frontend-configuration/upgrade/${environment}/API_BASE_URL)',
                BASE_HREF_PREFIX: '@ssm(/frontend-configuration/upgrade/${environment}/BASE_HREF_PREFIX)',
                GOOGLE_CLIENT_ID: '@ssm(/frontend-configuration/upgrade/${environment}/GOOGLE_CLIENT_ID)',
                GOOGLE_SERVICE_ACCOUNT_ID: '@ssm(/frontend-configuration/upgrade/${environment}/GOOGLE_SERVICE_ACCOUNT_ID)',
                npm_config_tag: 'latest',
            ],
            automatedBranchBuilds: [
                "dev",
                "release/.*"
            ],
            fileFilter: [
                exclude: [
                    "gitbook/.*"
                ]
            ]
        ],
        "upgrade-backend-tests": [
            artifactType: "codeartifact",
            versioning: "none",
            skipArtifactUpload: true,
            buildScripts: [
                [
                    script: 'npx yarn workspace upgrade-backend test',
                    githubCheck: '${projectName} test',
                    log: '${projectName}-test.log'
                ]
            ]
        ],
    ],
    deployments: [
        UpgradeService: [
            projects: ["upgrade-service"],
            automated: [
                [
                    type: "defaultBranch",
                    environment: "qa"
                ],
                [
                    branchRegex: "release/.*",
                    environment: "staging"
                ]

            ],
            jobs: [
                [
                    job: "Upgrade-Service-Deploy",
                    type: "bluegreen"
                ]
            ]
        ],
        Upgrade: [
            projects: ["upgrade"],
            automated: [
                [
                    type: "defaultBranch",
                    environment: "qa"
                ],
                [
                    branchRegex: "release/.*",
                    environment: "staging"
                ]
            ],
            jobs: [
                [
                    job: "Upgrade-Frontend-Deploy"
                ]
            ]
        ],
    ],
    prChecks: [
        "checks": [
           "lint": [
             buildScripts: [
               [
                 script: 'npx yarn lint',
                 githubCheck: 'lint',
                 log: 'lint.log'
               ]
             ]
           ]
        ]
    ]
)
