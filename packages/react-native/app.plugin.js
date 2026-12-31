// For the `plugins` of an `app.json`: builds the iOS app for the Mac too, as a real Mac app (Mac Catalyst).
const {
    withDangerousMod,
    withPodfileProperties,
    withXcodeProject,
} = require('expo/config-plugins')
const { readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')

/**
 * `react-native-screens` calls something the Mac does not have. This is the open change of
 * https://github.com/software-mansion/react-native-screens/pull/5565: take it out once your version has that.
 */
function fixScreens(root) {
    const file = join(
        root,
        'node_modules/react-native-screens/ios/RNSScreen.mm',
    )
    const text = readFileSync(file, 'utf8')
    writeFileSync(
        file,
        text.replaceAll(
            '#if !TARGET_OS_TV && !TARGET_OS_VISION && RNS_IPHONE_OS_VERSION_AVAILABLE(26_1)',
            '#if !TARGET_OS_TV && !TARGET_OS_VISION && !TARGET_OS_MACCATALYST && RNS_IPHONE_OS_VERSION_AVAILABLE(26_1)',
        ),
    )
}

module.exports = config => {
    // The modules that Expo ships built are only for phones, so they are built here.
    config = withPodfileProperties(config, properties => {
        properties.modResults.EXPO_USE_PRECOMPILED_MODULES = 'false'

        return properties
    })
    config = withXcodeProject(config, project => {
        const configurations =
            project.modResults.pbxXCBuildConfigurationSection()
        for (const { buildSettings } of Object.values(configurations)) {
            if (buildSettings?.PRODUCT_BUNDLE_IDENTIFIER !== undefined) {
                Object.assign(buildSettings, {
                    SUPPORTS_MACCATALYST: 'YES',
                    SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD: 'NO',
                    DERIVE_MACCATALYST_PRODUCT_BUNDLE_IDENTIFIER: 'NO',
                    TARGETED_DEVICE_FAMILY: '"1,2,6"',
                })
            }
        }

        return project
    })

    return withDangerousMod(config, [
        'ios',
        project => {
            const file = join(project.modRequest.platformProjectRoot, 'Podfile')
            const text = readFileSync(file, 'utf8')
            const changed = text
                .replace(
                    ':mac_catalyst_enabled => false',
                    ':mac_catalyst_enabled => true',
                )
                // The macOS of a library follows from its iOS, and Xcode knows none for the 15.1 of React Native. So all have that of the app.
                .replace(
                    /(:ccache_enabled => ccache_enabled\?\(podfile_properties\),\n {4}\)\n)/,
                    `$1    installer.pods_project.targets.flat_map(&:build_configurations).each do |one|
      one.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = podfile_properties['ios.deploymentTarget'] || '16.4'
    end
    installer.pods_project.targets.select { |one| ['React-Core-prebuilt', 'ReactNativeDependencies'].include?(one.name) }.each do |one|
      phase = one.new_shell_script_build_phase('Link the frameworks for the Mac')
      phase.shell_script = File.read('${join(__dirname, 'relink.sh')}').gsub('$PRODUCT_NAME', one.name)
      phase.always_out_of_date = '1'
    end
`,
                )
            if (
                !changed.includes(':mac_catalyst_enabled => true') ||
                !changed.includes('IPHONEOS_DEPLOYMENT_TARGET')
            ) {
                throw new Error('The Podfile has no setting for the Mac.')
            }
            writeFileSync(file, changed)
            fixScreens(project.modRequest.projectRoot)

            return project
        },
    ])
}
