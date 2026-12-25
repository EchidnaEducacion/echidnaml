#!/usr/bin/env python3
"""Reduce el tamaño de un modelo MobileNet de TensorFlow.js para LearningML.

- Quita la capa final, que clasifica en las 1000 categorías de ImageNet. LearningML
  solo usa las características de `global_pool`.
- Guarda los pesos float32 como float16. TensorFlow.js los convierte a float32 al cargarlos.

Uso (necesita numpy):
    python3 scripts/quantize-mobilenet.py <carpeta del modelo original> <carpeta de salida>
"""
import json
import sys
from pathlib import Path

import numpy as np

OUTPUT_NODE = 'module_apply_default/MobilenetV1/Logits/global_pool'
SHARD_BYTES = 4 * 1024 * 1024
DTYPES = {'float32': np.float32, 'int32': np.int32}


def main(source, target):
    model = json.loads((source / 'model.json').read_text())
    [group] = model['weightsManifest']
    if any('quantization' in weight for weight in group['weights']):
        sys.exit('El modelo ya está cuantizado: usa el original.')

    # Nodos de los que depende la salida que usa LearningML.
    nodes = {node['name']: node for node in model['modelTopology']['node']}
    needed, pending = set(), [OUTPUT_NODE]
    while pending:
        name = pending.pop()
        if name not in needed:
            needed.add(name)
            pending += [i.lstrip('^').split(':')[0] for i in nodes[name].get('input', [])]
    model['modelTopology']['node'] = [n for n in model['modelTopology']['node'] if n['name'] in needed]

    data = b''.join((source / path).read_bytes() for path in group['paths'])
    offset, weights, output = 0, [], b''
    for weight in group['weights']:
        dtype = DTYPES[weight['dtype']]
        count = int(np.prod(weight['shape']))
        values = np.frombuffer(data, dtype, count, offset)
        offset += values.nbytes
        if weight['name'] not in needed:
            continue
        if dtype is np.float32:
            values = values.astype(np.float16)
            if not np.isfinite(values).all():
                sys.exit(f"{weight['name']} no cabe en float16.")
            weight = {**weight, 'quantization': {'dtype': 'float16'}}
        weights.append(weight)
        output += values.tobytes()
    if offset != len(data):
        sys.exit('El tamaño de los pesos no coincide con el manifiesto.')

    shards = [output[i:i + SHARD_BYTES] for i in range(0, len(output), SHARD_BYTES)]
    group['paths'] = [f'group1-shard{i}of{len(shards)}' for i in range(1, len(shards) + 1)]
    group['weights'] = weights
    target.mkdir(parents=True, exist_ok=True)
    for path, shard in zip(group['paths'], shards):
        (target / path).write_bytes(shard)
    (target / 'model.json').write_text(json.dumps(model))
    print(f'{len(data) / 1e6:.1f} MB -> {len(output) / 1e6:.1f} MB en {len(shards)} fragmentos')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(Path(sys.argv[1]), Path(sys.argv[2]))
