import {
  aws_connect as connect,
  ContextProvider,
  IResolvable,
  IResource,
  Resource,
  Token,
  ValidationError,
} from 'aws-cdk-lib';
import * as cxschema from 'aws-cdk-lib/cloud-assembly-schema';
import { lit } from 'aws-cdk-lib/core/lib/helpers-internal';
import { addConstructMetadata } from 'aws-cdk-lib/core/lib/metadata-resource';
import { Construct } from 'constructs';
import { IInstance } from './instance';

export interface IPredefinedAttribute extends IResource {
  readonly predefinedAttributeArn: string;
  readonly name: string;
}

export interface PredefinedAttributeProps {
  readonly instance: IInstance;
  /**
   * The name of the routing profile.
   */
  readonly name: string;
  /**
   * The purposes of the predefined attribute
   *
   * Valid purposes are:
   *  - proficiency
   *  - analytics
   *  - contact-attributes-search
   */
  readonly purposes?: Array<string>;
  /**
   * The values of the predefined attribute
   */
  readonly values: Array<string>;
  /**
   * Enable strict validation on the specific values that this predefined attribute can hold.
   */
  readonly enableValueValidationOnAssociation?: boolean | IResolvable;
  /**
   * Allow the predefined attribute to show up and be managed in the Connect UI
   *
   * Does not appear to work
   */
  readonly isReadOnly?: boolean | IResolvable;
}

const DUMMY_PROPS = {
  instanceArn: 'instance-arn',
  predefinedAttributeArn: 'routing-profile-arn',
};

export interface PredefinedAttributeLookupOptions {
  readonly instanceArn: string;
  readonly name?: string;
}

export class PredefinedAttribute extends Resource implements IPredefinedAttribute {
  public static fromLookup(scope: Construct, id: string, options: PredefinedAttributeLookupOptions): IPredefinedAttribute {
    if (Token.isUnresolved(options.name)
      || Token.isUnresolved(options.instanceArn)) {
      throw new ValidationError(lit`Arguments`, 'All arguments to RoutingP_rofile.fromLookup() must be concrete (no Tokens)', scope);
    }

    const filter: any = {};

    filter.resourceModel = {
      InstanceArn: options.instanceArn,
    };
    if (options.name) {
      filter.propertyMatch ||= {};
      filter.propertyMatch.Name = options.name;
    }

    const response: { [key: string]: any }[] = ContextProvider.getValue(scope, {
      provider: cxschema.ContextProvider.CC_API_PROVIDER,
      props: {
        typeName: 'AWS::Connect::PredefinedAttribute',
        ...filter,
        propertiesToReturn: ['Name'],
        expectedMatchCount: 'exactly-one',
      } as cxschema.CcApiContextQuery,
      dummyValue: undefined,
    }).value;

    let instance = undefined;
    if (response && response[0]) {
      instance = {
        instanceArn: options.instanceArn,
        predefinedAttributeArn: options.instanceArn + '|' + response[0].Name,
        name: response[0].Name,
      };
    }
    return new LookedUpPredefinedAttribute(scope, id, instance ?? DUMMY_PROPS, instance === undefined);
  }

  private readonly resource: connect.CfnPredefinedAttribute;

  constructor(scope: Construct, id: string, props: PredefinedAttributeProps) {
    super(scope, id);

    addConstructMetadata(this, props);

    this.resource = new connect.CfnPredefinedAttribute(this, 'Resource', {
      instanceArn: props.instance.instanceArn,
      name: props.name,
      attributeConfiguration: {
        enableValueValidationOnAssociation: props.enableValueValidationOnAssociation,
        isReadOnly: props.isReadOnly,
      },
      purposes: props.purposes,
      values: {
        stringList: props.values,
      },
    });
  }

  get name(): string {
    return this.resource.name;
  }

  get predefinedAttributeArn(): string {
    return this.resource.ref;
  }
}

class LookedUpPredefinedAttribute extends Resource implements IPredefinedAttribute {
  public readonly predefinedAttributeArn: string;
  public readonly instanceArn: string;
  public readonly name: string;
  public readonly incompleteDefinition: boolean;

  constructor(scope: Construct, id: string, props: any, isIncomplete: boolean) {
    super(scope, id, {
      region: props.region,
      account: props.ownerAccountId,
    });

    addConstructMetadata(this, id);

    this.instanceArn = props.instanceArn;
    this.predefinedAttributeArn = props.predefinedAttributeArn;
    this.name = props.name;
    this.incompleteDefinition = isIncomplete;
  }
}