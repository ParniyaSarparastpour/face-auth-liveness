export function validateRandomForest(model, featureCount) {
  if (
    model.modelType !== 'random_forest' ||
    model.schemaVersion !== 1 ||
    !Array.isArray(model.trees) ||
    model.trees.length === 0
  ) {
    return false;
  }

  return model.trees.every((tree) => {
    const keys = [
      'left',
      'right',
      'feature',
      'threshold',
      'probability',
    ];

    if (!keys.every((key) => Array.isArray(tree[key]))) {
      return false;
    }

    const n = tree.left.length;

    if (
      n === 0 ||
      !keys.every((key) => tree[key].length === n)
    ) {
      return false;
    }

    for (let i = 0; i < n; i++) {
      const left = tree.left[i];
      const right = tree.right[i];
      const feature = tree.feature[i];
      const probability = tree.probability[i];

      if (
        !Number.isFinite(probability) ||
        probability < 0 ||
        probability > 1 ||
        !Number.isFinite(tree.threshold[i])
      ) {
        return false;
      }

      if (left === -1 && right === -1) {
        continue;
      }

      if (
        !Number.isInteger(left) ||
        !Number.isInteger(right) ||
        left <= i ||
        right <= i ||
        left >= n ||
        right >= n ||
        !Number.isInteger(feature) ||
        feature < 0 ||
        feature >= featureCount
      ) {
        return false;
      }
    }

    return true;
  });
}


export function predictRandomForest(model, features) {
  const values = Float32Array.from(features);

  if (
    values.length !== model.featureNames.length ||
    !values.every(Number.isFinite)
  ) {
    throw new Error('Invalid Random Forest features.');
  }

  let sum = 0;

  for (const tree of model.trees) {
    let node = 0;

    while (tree.left[node] !== -1) {
      const feature = tree.feature[node];
      const threshold = tree.threshold[node];

      node = values[feature] <= threshold
        ? tree.left[node]
        : tree.right[node];
    }

    sum += tree.probability[node];
  }

  return sum / model.trees.length;
}
