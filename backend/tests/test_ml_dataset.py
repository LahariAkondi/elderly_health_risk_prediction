import pandas as pd

from ml.features import ALCOHOL_USE, CLASSES, RAW_COLUMNS, TARGET
from ml.generate_dataset import CLASS_SHARES, MISSING_COLUMNS, generate, load_dataset


def test_generation_is_reproducible():
    a, _ = generate(800, seed=3)
    b, _ = generate(800, seed=3)
    pd.testing.assert_frame_equal(a, b)


def test_schema_classes_and_shares():
    df, meta = generate(3000, seed=1)
    assert list(df.columns) == ["record_id", *RAW_COLUMNS, TARGET]
    assert set(df[TARGET]) == set(CLASSES)
    shares = df[TARGET].value_counts(normalize=True)
    for cls, target in CLASS_SHARES.items():
        assert abs(shares[cls] - target) < 0.04  # quantile cut + small label noise
    assert meta["synthetic"] is True


def test_population_is_60_plus_and_plausible():
    df, _ = generate(3000, seed=2)
    assert df["age"].between(60, 99).all()
    assert (df["diastolic_bp"] < df["systolic_bp"]).all()
    assert df["spo2"].dropna().between(70, 100).all()


def test_missingness_only_in_declared_columns():
    df, _ = generate(3000, seed=4)
    missing = df.columns[df.isna().any()].tolist()
    assert set(missing) == set(MISSING_COLUMNS)


def test_csv_round_trip_keeps_none_category(tmp_path):
    """Regression: pandas reads the string 'None' as NaN unless told otherwise."""
    df, _ = generate(1000, seed=5)
    path = tmp_path / "d.csv"
    df.to_csv(path, index=False)
    loaded = load_dataset(path)
    assert "None" in set(loaded["alcohol_use"].dropna())
    assert set(loaded["alcohol_use"].dropna()) <= set(ALCOHOL_USE)
    assert loaded["alcohol_use"].isna().sum() == df["alcohol_use"].isna().sum()
