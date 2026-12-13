"""Budget kill switch.

Triggered by SNS when the "Zero-Spend-Budget" budget (which counts credits)
reports more than $1 of actual spend, i.e. usage the credits no longer cover.
It stops every running EC2 instance and every available RDS instance/cluster
in every enabled region.

Stopping is reversible: start the instances again from the console once the
bill is sorted. It does NOT stop storage charges (EBS volumes, snapshots, RDS
storage) or Lightsail, which bills stopped instances at the full rate.

Send {"dryRun": true} (directly or as the SNS message) to list what would be
stopped without stopping anything.
"""

import json

import boto3


def _dry_run(event):
    if event.get("dryRun"):
        return True
    for record in event.get("Records", []):
        try:
            if json.loads(record["Sns"]["Message"]).get("dryRun"):
                return True
        except (KeyError, TypeError, ValueError):
            pass
    return False


def handler(event, _context):
    dry = _dry_run(event)
    regions = [r["RegionName"] for r in boto3.client("ec2").describe_regions()["Regions"]]
    report = {"dryRun": dry, "ec2": {}, "rds": {}, "errors": {}}

    for region in regions:
        try:
            ec2 = boto3.client("ec2", region_name=region)
            ids = [
                i["InstanceId"]
                for page in ec2.get_paginator("describe_instances").paginate(
                    Filters=[{"Name": "instance-state-name", "Values": ["pending", "running"]}]
                )
                for r in page["Reservations"]
                for i in r["Instances"]
            ]
            if ids:
                report["ec2"][region] = ids
                if not dry:
                    ec2.stop_instances(InstanceIds=ids)

            rds = boto3.client("rds", region_name=region)
            stopped = []
            for c in rds.describe_db_clusters().get("DBClusters", []):
                if c.get("Status") == "available" and c.get("EngineMode") != "serverless":
                    stopped.append(c["DBClusterIdentifier"])
                    if not dry:
                        rds.stop_db_cluster(DBClusterIdentifier=c["DBClusterIdentifier"])
            for d in rds.describe_db_instances().get("DBInstances", []):
                if d.get("DBInstanceStatus") == "available" and not d.get("DBClusterIdentifier"):
                    stopped.append(d["DBInstanceIdentifier"])
                    if not dry:
                        rds.stop_db_instance(DBInstanceIdentifier=d["DBInstanceIdentifier"])
            if stopped:
                report["rds"][region] = stopped
        except Exception as exc:  # keep going in other regions
            report["errors"][region] = str(exc)[:300]

    print(json.dumps(report))
    return report
