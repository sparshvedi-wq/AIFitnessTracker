import DeclaredAgeRange
import ExpoModulesCore
import UIKit

public final class TallyAgeRangeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TallyAgeRange")

    AsyncFunction("requestRange") { (promise: Promise) in
      Task { @MainActor in
        let result = await self.requestRange()
        promise.resolve(result)
      }
    }
  }

  @MainActor
  private func requestRange() async -> String {
    guard #available(iOS 26.2, *) else { return "manual" }

    do {
      let service = AgeRangeService.shared
      if #available(iOS 26.4, *) {
        let features = try await service.requiredRegulatoryFeatures
        guard features.contains(.declaredAgeRangeRequired) else { return "manual" }
      } else {
        guard try await service.isEligibleForAgeFeatures else { return "manual" }
      }

      guard let presenter = appContext?.utilities?.currentViewController() else { return "unavailable" }
      let response = try await service.requestAgeRange(ageGates: 13, 18, in: presenter)
      guard case let .sharing(range) = response else { return "unavailable" }

      if let lower = range.lowerBound, lower >= 18 { return "18+" }
      if let upper = range.upperBound, upper < 13 { return "under-13" }
      if let lower = range.lowerBound, lower >= 13,
        let upper = range.upperBound, upper < 18 { return "13-17" }
      return "unavailable"
    } catch {
      return "unavailable"
    }
  }
}
