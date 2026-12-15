package com.fms.portal.identity.infrastructure.adapter.out.persistence;

import com.fms.portal.identity.domain.model.Area;
import com.fms.portal.identity.domain.port.out.AreaRepositoryPort;
import com.fms.portal.shared.domain.AreaCode;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;

@Component
public class AreaPersistenceAdapter implements AreaRepositoryPort {

    private final SpringDataAreaRepository repository;

    public AreaPersistenceAdapter(SpringDataAreaRepository repository) {
        this.repository = repository;
    }

    @Override
    public List<Area> findAllActive() {
        return repository.findByActiveTrueOrderByCodeAsc().stream().map(this::toDomain).toList();
    }

    @Override
    public Optional<Area> findByCode(AreaCode code) {
        return repository.findById(code.value()).map(this::toDomain);
    }

    @Override
    public boolean existsByCode(AreaCode code) {
        return repository.existsById(code.value());
    }

    @Override
    public Area save(Area area) {
        AreaJpaEntity entity = new AreaJpaEntity(area.code().value(), area.name(), area.active(), area.createdAt());
        return toDomain(repository.save(entity));
    }

    private Area toDomain(AreaJpaEntity e) {
        return new Area(AreaCode.of(e.getCode()), e.getName(), e.isActive(), e.getCreatedAt());
    }
}
