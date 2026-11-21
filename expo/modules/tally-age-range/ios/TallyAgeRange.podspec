Pod::Spec.new do |s|
  s.name = 'TallyAgeRange'
  s.version = '1.0.0'
  s.summary = 'Declared Age Range integration for Tally'
  s.description = s.summary
  s.homepage = 'https://aifitnesstracker-production.up.railway.app'
  s.license = { :type => 'Proprietary' }
  s.author = 'Tally'
  s.source = { :git => '' }
  s.platform = :ios, '16.4'
  s.swift_version = '5.9'
  s.static_framework = true
  s.source_files = '**/*.swift'
  s.weak_frameworks = 'DeclaredAgeRange'
  s.dependency 'ExpoModulesCore'
end
