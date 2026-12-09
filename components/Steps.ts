import React from 'react';
import { findLastIndex } from 'lodash-es';

type AnyStep = Step & { index?: number };

type Step = {
  /** The step name, **must be unique**. */
  name: string;
  /** A function triggered when leaving the step. Return false to abort. */
  validate?: (action?: string) => boolean | Promise<boolean>;
  /** A boolean indicating if the step has been completed */
  isCompleted?: boolean;
};

/** A step as it can be passed around: `index` is missing for raw (unbuilt) steps */
type BuiltStep = Step & {
  index: number;
  isLastStep: boolean;
  isVisited: boolean;
};

type StepsProps = {
  /** The steps list */
  steps: Step[];
  /** The current step name. The step must be present in `steps` */
  currentStepName: string;
  /** Called to change step */
  onStepChange: (step: AnyStep) => void;
  /** Called when the last step is submitted */
  onComplete: () => void;
  /** A function that gets passed everything needed to show the current step */
  children: (props: {
    currentStep: BuiltStep;
    prevStep: BuiltStep | null;
    nextStep: BuiltStep | null;
    lastValidStep: BuiltStep | null;
    isValidating: boolean;
    lastVisitedStep: BuiltStep;
    steps: BuiltStep[];
    goNext: () => Promise<boolean | void>;
    goBack?: () => boolean;
    goToStep: (step: AnyStep, opts?: { ignoreValidation?: boolean; action?: string }) => Promise<boolean>;
    isValidStep: boolean;
  }) => React.ReactNode;
  /** If false on initial mount, the check for steps completion (and thus the redirect) will be delayed until the flag becomes true */
  delayCompletionCheck: boolean;
};

type StepsState = {
  /** A set of visited steps */
  visited: Set<string>;
  /** True if an async `validate` is currently running */
  isValidating: boolean;
};

/**
 * A stepper component to manage state and validations for multi-steps processes.
 */
export default class Steps extends React.Component<StepsProps, StepsState> {
  state: StepsState = {
    /** A set of visited steps */
    visited: new Set<string>(),
    /** True if an async `validate` is currently running */
    isValidating: false,
  };

  componentDidMount() {
    if (!this.props.delayCompletionCheck) {
      this.redirectIfStepIsInvalid();
    }
  }

  componentDidUpdate(oldProps: StepsProps) {
    if (!this.props.delayCompletionCheck) {
      if (oldProps.delayCompletionCheck || oldProps.currentStepName !== this.props.currentStepName) {
        this.redirectIfStepIsInvalid();
      }
    }
  }

  redirectIfStepIsInvalid = () => {
    const currentStep = this.getStepByName(this.props.currentStepName);
    const lastValidStep = this.getLastCompletedStep();
    const maxIdx = lastValidStep ? lastValidStep.index + 1 : 0;
    if (!currentStep || currentStep.index > maxIdx) {
      this.onInvalidStep(currentStep, lastValidStep);
    } else {
      this.props.steps.slice(0, currentStep.index + 1).map(this.markStepAsVisited);
    }
  };

  onInvalidStep = (step: BuiltStep | null, lastValidStep: BuiltStep | null) => {
    const firstStep = this.getStepByIndex(0);
    const targetStep = lastValidStep ? this.getStepByIndex(lastValidStep.index + 1) : firstStep;
    // `goToStep` reads `step.index`: a missing step is not expected here
    return this.goToStep(targetStep!, { ignoreValidation: true });
  };

  markStepAsVisited = (step: Step) => {
    this.setState(state => ({ visited: state.visited.add(step.name) }));
  };

  /** Build a step to be passed to children */
  buildStep = (baseStep: Step, index: number): BuiltStep => {
    return {
      ...baseStep,
      index: index,
      isLastStep: index === this.props.steps.length - 1,
      isVisited: this.state.visited.has(baseStep.name),
    };
  };

  getLastCompletedStep() {
    const { steps } = this.props;
    const firstInvalidStepIdx = steps.findIndex(step => !step.isCompleted);
    let lastValidStepIdx = firstInvalidStepIdx - 1;

    if (firstInvalidStepIdx === -1) {
      // No invalid step, last step is valid
      lastValidStepIdx = steps.length - 1;
    } else if (firstInvalidStepIdx === 0) {
      return null;
    }

    return this.buildStep(steps[lastValidStepIdx], lastValidStepIdx);
  }

  getLastVisitedStep(lastVisitedStep: BuiltStep | null) {
    const lastVisitedStepIdx = findLastIndex(
      this.props.steps,
      s => this.state.visited.has(s.name),
      lastVisitedStep && !lastVisitedStep.isLastStep ? lastVisitedStep.index + 1 : this.props.steps.length - 1,
    );

    const returnedStepIdx = lastVisitedStepIdx === -1 ? 0 : lastVisitedStepIdx;
    return this.buildStep(this.props.steps[returnedStepIdx], returnedStepIdx);
  }

  getStepByIndex(stepIdx: number): BuiltStep | null {
    return stepIdx === -1 || stepIdx >= this.props.steps.length
      ? null
      : this.buildStep(this.props.steps[stepIdx], stepIdx);
  }

  getStepByName(stepName: string): BuiltStep | null {
    return this.getStepByIndex(this.props.steps.findIndex(s => s.name === stepName));
  }

  validateCurrentStep = async (action: string | null = null) => {
    const currentStep = this.getStepByName(this.props.currentStepName);
    if (!currentStep) {
      return false;
    } else if (currentStep.validate) {
      this.setState({ isValidating: true });
      // `null` (no action) is forwarded as is
      const result = await currentStep.validate(action as string | undefined);
      this.setState({ isValidating: false });
      if (!result) {
        return false;
      }
    } else if (currentStep.isCompleted === false && action !== 'prev') {
      return false;
    }

    return true;
  };

  // --- Callbacks passed to child component ---

  /** Go to the next step. Will be blocked if current step is not validated. */
  goNext = async () => {
    // The current step always exists when the buttons are displayed
    const currentStep = this.getStepByName(this.props.currentStepName)!;
    if (currentStep.index === this.props.steps.length - 1) {
      if (await this.validateCurrentStep()) {
        return this.props.onComplete();
      }
    } else {
      const nextStep = this.props.steps[currentStep.index + 1];
      this.goToStep(this.buildStep(nextStep, currentStep.index + 1));
    }
    return true;
  };

  /** Go to previous step. Will be blocked if current step is not validated. */
  goBack = () => {
    const currentStep = this.getStepByName(this.props.currentStepName);
    if (!currentStep || currentStep.index === 0) {
      return false;
    }

    const prevStep = this.props.steps[currentStep.index - 1];
    this.goToStep(this.buildStep(prevStep, currentStep.index - 1));
    return true;
  };

  /**
   * Go to given step. Will be blocked if current step is not validated, unless
   * if `opts.ignoreValidation` is true.
   */
  goToStep = async (step: AnyStep, opts: { ignoreValidation?: boolean; action?: string } = {}) => {
    const currentStep = this.getStepByName(this.props.currentStepName);
    let ignoreValidation = opts.ignoreValidation;
    // Raw steps have no index: `undefined` is never lower than another index
    if ((step.index as number) < (currentStep?.index as number)) {
      opts.action = 'prev';

      if (!ignoreValidation) {
        // Ignore validation when going back if it's a new step
        const lastValidStep = this.getLastCompletedStep();
        const lastVisitedStep = this.getLastVisitedStep(lastValidStep);
        ignoreValidation = lastVisitedStep.index === currentStep!.index;
      }
    }

    if (!ignoreValidation && !(await this.validateCurrentStep(opts.action))) {
      return false;
    }

    this.props.onStepChange(step);
    return true;
  };

  // --- Rendering ---

  render() {
    const currentStep = this.getStepByName(this.props.currentStepName);

    // Bad usage - `currentStepName` should always exist. We return null to
    // ensure this does not result in a crash, componentDidUpdate will take
    // care of the redirection.
    if (!currentStep) {
      return null;
    }

    const lastValidStep = this.getLastCompletedStep();
    const prevStep = this.getStepByIndex(currentStep.index - 1);
    const nextStep = this.getStepByIndex(currentStep.index + 1);
    return this.props.children({
      currentStep,
      prevStep,
      nextStep,
      lastValidStep,
      isValidating: this.state.isValidating,
      lastVisitedStep: this.getLastVisitedStep(lastValidStep),
      steps: this.props.steps.map(this.buildStep),
      goNext: this.goNext,
      goBack: currentStep.index > 0 ? this.goBack : undefined,
      goToStep: this.goToStep,
      isValidStep: lastValidStep ? lastValidStep.index + 1 >= currentStep.index : currentStep.index === 0,
    });
  }
}
